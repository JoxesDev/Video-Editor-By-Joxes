// SPDX-License-Identifier: GPL-3.0-or-later
import {
  AudioBufferSource,
  BufferTarget,
  CanvasSink,
  CanvasSource,
  getFirstEncodableAudioCodec,
  getFirstEncodableVideoCodec,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  WebMOutputFormat,
  type AudioCodec,
  type VideoCodec,
  type WrappedCanvas,
} from 'mediabunny';
import { Renderer2D } from '../render/Renderer2D';
import { overlaysAt, type ImageResolver } from '../render/overlays';
import type { Composition, CompositionClip, SourceResolver } from '../playback/TimelinePlayer';

export interface ExportOptions {
  width: number;
  height: number;
  fps: number;
  /** Progreso de 0 a 1. */
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
  /** Imágenes de las capas de imagen. */
  getImage?: ImageResolver;
}

export interface ExportResult {
  blob: Blob;
  mimeType: string;
  extension: 'mp4' | 'webm';
  codec: VideoCodec;
  /** Códec de audio usado; null si el video salió sin audio. */
  audioCodec: AudioCodec | null;
  /** Hay clips con audio pero el navegador no pudo codificarlo. */
  audioSkipped: boolean;
}

const SAMPLE_RATE = 48000;
const CHANNELS = 2;
/** El audio se mezcla y codifica en bloques, intercalado con el video (menos memoria). */
const CHUNK_SECONDS = 5;

export class ExportCancelledError extends Error {
  constructor() {
    super('Exportación cancelada');
  }
}

/** Elige contenedor y códec: MP4 con H.264 si el navegador puede codificarlo; si no, WebM. */
async function pickFormat(width: number, height: number) {
  const mp4 = await getFirstEncodableVideoCodec(['avc', 'hevc'], { width, height, bitrate: QUALITY_HIGH });
  if (mp4) {
    return {
      codec: mp4,
      format: new Mp4OutputFormat({ fastStart: 'in-memory' }),
      mimeType: 'video/mp4',
      extension: 'mp4' as const,
    };
  }
  const webm = await getFirstEncodableVideoCodec(['vp9', 'vp8', 'av1'], {
    width,
    height,
    bitrate: QUALITY_HIGH,
  });
  if (webm) {
    return { codec: webm, format: new WebMOutputFormat(), mimeType: 'video/webm', extension: 'webm' as const };
  }
  throw new Error('Este navegador no puede codificar video. Prueba con Chrome, Edge o Safari actualizados.');
}

/**
 * Mezcla el audio de todos los clips en el intervalo [from, to) de la línea de tiempo,
 * respetando recortes y volumen. Usa un OfflineAudioContext (renderiza más rápido que tiempo real).
 */
async function mixAudio(
  comp: Composition,
  resolve: SourceResolver,
  from: number,
  to: number,
): Promise<AudioBuffer> {
  const length = Math.max(1, Math.round((to - from) * SAMPLE_RATE));
  const ctx = new OfflineAudioContext(CHANNELS, length, SAMPLE_RATE);

  for (const clip of comp.clips) {
    const clipEnd = clip.start + (clip.out - clip.in);
    if (clipEnd <= from || clip.start >= to || clip.volume <= 0) continue;
    const sink = resolve(clip.sourceId)?.audio;
    if (!sink) continue;

    // Parte del archivo que cae dentro del bloque
    const srcFrom = clip.in + Math.max(0, from - clip.start);
    const srcTo = Math.min(clip.out, clip.in + (to - clip.start));
    const gain = ctx.createGain();
    gain.gain.value = clip.volume;
    gain.connect(ctx.destination);

    for await (const { buffer, timestamp } of sink.buffers(srcFrom, srcTo)) {
      const offset = Math.max(0, srcFrom - timestamp);
      const end = Math.min(timestamp + buffer.duration, srcTo);
      const duration = end - (timestamp + offset);
      if (duration <= 0) continue;
      const when = clip.start + (timestamp + offset - clip.in) - from;
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.connect(gain);
      node.start(Math.max(0, when), offset, duration);
    }
  }
  return ctx.startRendering();
}

/**
 * Exporta la composición a un archivo de video.
 * Recorre la línea de tiempo a `fps` cuadros por segundo, dibuja cada cuadro en un canvas del
 * tamaño de salida y lo codifica con WebCodecs (vía Mediabunny). Todo ocurre en el navegador.
 */
export async function exportComposition(
  comp: Composition,
  resolve: SourceResolver,
  options: ExportOptions,
): Promise<ExportResult> {
  const { width, height, fps, onProgress, signal } = options;
  if (comp.duration <= 0) throw new Error('No hay nada que exportar.');

  const { codec, format, mimeType, extension } = await pickFormat(width, height);

  const canvas = document.createElement('canvas');
  const renderer = new Renderer2D(canvas, options.getImage);
  renderer.setResolution(width, height);

  const output = new Output({ format, target: new BufferTarget() });
  const videoSource = new CanvasSource(canvas, { codec, bitrate: QUALITY_HIGH, keyFrameInterval: 1 });
  output.addVideoTrack(videoSource, { frameRate: fps });

  // Audio: solo si algún clip suena. AAC en MP4 (Opus como alternativa).
  const hasAudio = comp.clips.some((c) => c.volume > 0 && resolve(c.sourceId)?.audio);
  let audioCodec: AudioCodec | null = null;
  let audioSource: AudioBufferSource | null = null;
  if (hasAudio) {
    const preferred = (['aac', 'opus'] as AudioCodec[]).filter((c) =>
      format.getSupportedAudioCodecs().includes(c),
    );
    audioCodec = await getFirstEncodableAudioCodec(preferred, {
      numberOfChannels: CHANNELS,
      sampleRate: SAMPLE_RATE,
      bitrate: QUALITY_HIGH,
    });
    if (audioCodec) {
      audioSource = new AudioBufferSource({ codec: audioCodec, bitrate: QUALITY_HIGH });
      output.addAudioTrack(audioSource);
    }
  }
  await output.start();
  let audioUntil = 0; // hasta dónde se ha codificado el audio

  const totalFrames = Math.max(1, Math.round(comp.duration * fps));
  const sinks = new Map<string, CanvasSink>();

  // Estado del recorrido del clip actual
  let clipIndex = -1;
  let iterator: AsyncGenerator<WrappedCanvas, void, unknown> | null = null;
  let current: WrappedCanvas | null = null;
  let next: WrappedCanvas | null = null;

  const openClip = async (clip: CompositionClip) => {
    await iterator?.return();
    const source = resolve(clip.sourceId);
    if (!source) throw new Error('Falta un archivo del proyecto.');
    let sink = sinks.get(clip.sourceId);
    if (!sink) {
      sink = source.createSink(width, height);
      sinks.set(clip.sourceId, sink);
    }
    iterator = sink.canvases(clip.in, clip.out);
    current = (await iterator.next()).value ?? null;
    next = (await iterator.next()).value ?? null;
  };

  try {
    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) throw new ExportCancelledError();

      const t = i / fps;
      // Antes de los cuadros de un bloque nuevo, se codifica el audio de ese bloque.
      if (audioSource && t >= audioUntil - 1e-9 && audioUntil < comp.duration) {
        const to = Math.min(comp.duration, audioUntil + CHUNK_SECONDS);
        await audioSource.add(await mixAudio(comp, resolve, audioUntil, to));
        audioUntil = to;
      }
      // Clip que corresponde a este cuadro (los clips están ordenados).
      let index = clipIndex < 0 ? 0 : clipIndex;
      while (index < comp.clips.length - 1) {
        const c = comp.clips[index];
        if (t < c.start + (c.out - c.in)) break;
        index++;
      }
      const clip = comp.clips[index] as CompositionClip | undefined;
      renderer.setOverlays(overlaysAt(comp.overlays, t));

      if (!clip || t >= clip.start + (clip.out - clip.in)) {
        // Después del último clip (quedan capas de texto/imagen): fondo negro.
        renderer.clear();
      } else {
        if (index !== clipIndex) {
          clipIndex = index;
          await openClip(clip);
        }
        // Avanza en el archivo hasta el cuadro que se ve en este instante.
        const sourceTime = clip.in + (t - clip.start);
        while (next && next.timestamp <= sourceTime + 1e-6) {
          current = next;
          next = (await iterator!.next()).value ?? null;
        }
        if (current) renderer.drawFrame(current.canvas);
        else renderer.clear();
      }

      await videoSource.add(t, 1 / fps);
      onProgress?.((i + 1) / totalFrames);
    }

    await (iterator as AsyncGenerator<WrappedCanvas, void, unknown> | null)?.return();
    await output.finalize();
  } catch (err) {
    await output.cancel().catch(() => {});
    throw err;
  }

  const buffer = (output.target as BufferTarget).buffer;
  if (!buffer) throw new Error('No se generó el archivo.');
  return {
    blob: new Blob([buffer], { type: mimeType }),
    mimeType,
    extension,
    codec,
    audioCodec: audioSource ? audioCodec : null,
    audioSkipped: hasAudio && !audioSource,
  };
}
