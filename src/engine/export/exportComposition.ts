// SPDX-License-Identifier: GPL-3.0-or-later
import {
  BufferTarget,
  CanvasSink,
  CanvasSource,
  getFirstEncodableVideoCodec,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  WebMOutputFormat,
  type VideoCodec,
  type WrappedCanvas,
} from 'mediabunny';
import { Renderer2D } from '../render/Renderer2D';
import type { Composition, CompositionClip, SourceResolver } from '../playback/TimelinePlayer';

export interface ExportOptions {
  width: number;
  height: number;
  fps: number;
  /** Progreso de 0 a 1. */
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
}

export interface ExportResult {
  blob: Blob;
  mimeType: string;
  extension: 'mp4' | 'webm';
  codec: VideoCodec;
}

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
  if (comp.clips.length === 0 || comp.duration <= 0) throw new Error('No hay clips para exportar.');

  const { codec, format, mimeType, extension } = await pickFormat(width, height);

  const canvas = document.createElement('canvas');
  const renderer = new Renderer2D(canvas);
  renderer.setResolution(width, height);

  const output = new Output({ format, target: new BufferTarget() });
  const videoSource = new CanvasSource(canvas, { codec, bitrate: QUALITY_HIGH, keyFrameInterval: 2 });
  output.addVideoTrack(videoSource, { frameRate: fps });
  await output.start();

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
      // Clip que corresponde a este cuadro (los clips están ordenados).
      let index = clipIndex < 0 ? 0 : clipIndex;
      while (index < comp.clips.length - 1) {
        const c = comp.clips[index];
        if (t < c.start + (c.out - c.in)) break;
        index++;
      }
      const clip = comp.clips[index];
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
  return { blob: new Blob([buffer], { type: mimeType }), mimeType, extension, codec };
}
