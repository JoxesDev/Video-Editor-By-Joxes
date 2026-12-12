// SPDX-License-Identifier: GPL-3.0-or-later
/// <reference lib="webworker" />
/**
 * Reconocimiento de voz con Whisper, dentro del navegador (transformers.js + ONNX Runtime).
 * Corre en un Worker para no congelar la interfaz. El modelo se descarga la primera vez desde
 * Hugging Face y el navegador lo guarda en caché para las siguientes.
 */
import { env, pipeline, type AutomaticSpeechRecognitionPipeline } from '@huggingface/transformers';

export type WhisperModel = 'tiny' | 'base';

export type WorkerRequest = {
  type: 'transcribe';
  audio: Float32Array; // 16 kHz, mono
  model: WhisperModel;
  language: string | null; // null = detectar
  /** Celular/tablet: modo liviano (un solo hilo, sin tarjeta gráfica) para no quedarse sin memoria. */
  lowMemory: boolean;
};

export type WorkerMessage =
  | { type: 'download'; progress: number } // 0–1
  | { type: 'status'; status: 'loading' | 'transcribing'; device: string }
  | { type: 'chunk'; time: number } // segundos ya procesados
  | { type: 'done'; chunks: { start: number; end: number; text: string }[] }
  | { type: 'error'; message: string };

const MODEL_IDS: Record<WhisperModel, string> = {
  tiny: 'onnx-community/whisper-tiny',
  base: 'onnx-community/whisper-base',
};

let loaded: { model: WhisperModel; asr: AutomaticSpeechRecognitionPipeline; device: string } | null = null;
const post = (m: WorkerMessage) => (self as unknown as Worker).postMessage(m);

async function load(model: WhisperModel, lowMemory: boolean) {
  if (loaded?.model === model) return loaded;
  await loaded?.asr.dispose();
  loaded = null;

  // En iPhone, ONNX Runtime con varios hilos reserva un bloque de memoria compartida enorme
  // y WebGPU suma más: Safari cierra la página. En celulares: un hilo y WebAssembly.
  if (lowMemory) env.backends.onnx.wasm!.numThreads = 1;
  // WebGPU si existe (mucho más rápido, solo en computador); si no, WebAssembly.
  const gpu =
    !lowMemory &&
    'gpu' in navigator &&
    (await (navigator as Navigator & { gpu: { requestAdapter(): Promise<unknown> } }).gpu
      .requestAdapter()
      .catch(() => null));
  const device = gpu ? 'webgpu' : 'wasm';
  post({ type: 'status', status: 'loading', device });

  const files = new Map<string, { loaded: number; total: number }>();
  const asr = (await pipeline('automatic-speech-recognition', MODEL_IDS[model], {
    device,
    dtype: device === 'webgpu' ? { encoder_model: 'fp32', decoder_model_merged: 'q4' } : 'q8',
    progress_callback: (p: { status: string; file?: string; loaded?: number; total?: number }) => {
      if (p.status === 'progress' && p.file && p.total) {
        files.set(p.file, { loaded: p.loaded ?? 0, total: p.total });
        let a = 0;
        let b = 0;
        for (const f of files.values()) {
          a += f.loaded;
          b += f.total;
        }
        post({ type: 'download', progress: b ? a / b : 0 });
      }
    },
  })) as AutomaticSpeechRecognitionPipeline;
  loaded = { model, asr, device };
  return loaded;
}

self.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const req = e.data;
  try {
    const { asr, device } = await load(req.model, req.lowMemory);
    post({ type: 'status', status: 'transcribing', device });

    // De a 30 s (lo que Whisper procesa de una vez), para informar el avance.
    const RATE = 16000;
    const WINDOW = 30 * RATE;
    const chunks: { start: number; end: number; text: string }[] = [];
    for (let offset = 0; offset < req.audio.length; offset += WINDOW) {
      const piece = req.audio.subarray(offset, Math.min(req.audio.length, offset + WINDOW));
      if (piece.length < RATE * 0.3) break;
      const base = offset / RATE;
      const out = (await asr(piece, {
        language: req.language ?? undefined,
        task: 'transcribe',
        return_timestamps: true,
      })) as { text: string; chunks?: { timestamp: [number, number | null]; text: string }[] };
      const pieceEnd = base + piece.length / RATE;
      for (const c of out.chunks ?? [{ timestamp: [0, piece.length / RATE] as [number, number], text: out.text }]) {
        const text = c.text.trim();
        if (!text) continue;
        const start = base + c.timestamp[0];
        const end = Math.min(pieceEnd, base + (c.timestamp[1] ?? piece.length / RATE));
        if (end > start) chunks.push({ start, end, text });
      }
      post({ type: 'chunk', time: pieceEnd });
    }
    post({ type: 'done', chunks });
  } catch (err) {
    post({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
