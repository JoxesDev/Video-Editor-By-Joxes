// SPDX-License-Identifier: GPL-3.0-or-later
import type { WhisperModel, WorkerMessage, WorkerRequest } from './whisper.worker';

export type { WhisperModel };

export interface TranscribeEvents {
  onDownload?: (progress: number) => void;
  onStatus?: (status: 'loading' | 'transcribing', device: string) => void;
  onProgress?: (seconds: number) => void;
}

let worker: Worker | null = null;

/** Celular o tablet (incluye iPad, que se presenta como Mac). */
export const isLowMemoryDevice = () =>
  /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);

/** Reconoce el habla de `audio` (16 kHz mono). Devuelve frases con su tiempo. */
export function transcribe(
  audio: Float32Array,
  model: WhisperModel,
  language: string | null,
  events: TranscribeEvents,
  signal?: AbortSignal,
): Promise<{ start: number; end: number; text: string }[]> {
  worker ??= new Worker(new URL('./whisper.worker.ts', import.meta.url), { type: 'module' });
  const w = worker;
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      // Para cortar de verdad hay que terminar el Worker (el modelo se vuelve a cargar de la caché).
      w.terminate();
      worker = null;
      reject(new DOMException('Cancelado', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    w.onmessage = (e: MessageEvent<WorkerMessage>) => {
      const m = e.data;
      if (m.type === 'download') events.onDownload?.(m.progress);
      else if (m.type === 'status') events.onStatus?.(m.status, m.device);
      else if (m.type === 'chunk') events.onProgress?.(m.time);
      else {
        signal?.removeEventListener('abort', onAbort);
        // En celulares se libera el modelo apenas termina, para devolverle la memoria al editor.
        if (isLowMemoryDevice()) {
          w.terminate();
          worker = null;
        }
        if (m.type === 'done') resolve(m.chunks);
        else reject(new Error(m.message));
      }
    };
    w.onerror = (e) => {
      signal?.removeEventListener('abort', onAbort);
      reject(new Error(e.message || 'No se pudo iniciar el reconocimiento de voz.'));
    };
    const req: WorkerRequest = { type: 'transcribe', audio, model, language, lowMemory: isLowMemoryDevice() };
    w.postMessage(req, [audio.buffer]);
  });
}
