// SPDX-License-Identifier: GPL-3.0-or-later
import {
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  getFirstEncodableAudioCodec,
  getFirstEncodableVideoCodec,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
  WebMOutputFormat,
  type AudioCodec,
  type VideoCodec,
  type VideoSample,
  type VideoSampleSink,
} from 'mediabunny';
import { Renderer2D } from '../render/Renderer2D';
import { overlaysAt, videoOverlayTime, type ImageResolver, type VideoOverlay } from '../render/overlays';
import { loadFonts } from '../render/fonts';
import {
  activeAt,
  audioItems,
  itemEnd,
  scheduleGain,
  type AudioResolver,
  type Composition,
  type CompositionClip,
  type SourceResolver,
} from '../playback/TimelinePlayer';

export interface ExportOptions {
  width: number;
  height: number;
  fps: number;
  /** Progreso de 0 a 1. */
  onProgress?: (progress: number) => void;
  signal?: AbortSignal;
  /** Imágenes de las capas de imagen. */
  getImage?: ImageResolver;
  /** Audio de la pista de música (si no se da, se busca con el mismo resolver de video). */
  resolveAudio?: AudioResolver;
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
export async function mixAudio(
  comp: Composition,
  resolve: AudioResolver,
  from: number,
  to: number,
  sampleRate = SAMPLE_RATE,
  channels = CHANNELS,
): Promise<AudioBuffer> {
  const length = Math.max(1, Math.round((to - from) * sampleRate));
  const ctx = new OfflineAudioContext(channels, length, sampleRate);

  for (const it of audioItems(comp)) {
    if (itemEnd(it) <= from || it.start >= to) continue;
    const sink = resolve(it.sourceId)?.audio;
    if (!sink) continue;

    // Parte del archivo que cae dentro del bloque
    const srcFrom = it.in + (Math.max(it.start, from) - it.start) * it.speed;
    const srcTo = Math.min(it.out, it.in + (to - it.start) * it.speed);
    const gain = ctx.createGain();
    // Volumen con subidas/bajadas (transiciones y fundidos de la música)
    scheduleGain(gain.gain, it.gain, from, (t) => t - from);
    gain.connect(ctx.destination);

    for await (const { buffer, timestamp } of sink.buffers(srcFrom, srcTo)) {
      const offset = Math.max(0, srcFrom - timestamp);
      const end = Math.min(timestamp + buffer.duration, srcTo);
      const duration = end - (timestamp + offset);
      if (duration <= 0) continue;
      const when = it.start + (timestamp + offset - it.in) / it.speed - from;
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.playbackRate.value = it.speed;
      node.connect(gain);
      node.start(Math.max(0, when), offset, duration);
    }
  }
  return ctx.startRendering();
}

/**
 * Lee los cuadros de un clip en orden y pide el siguiente por adelantado, así el decodificador
 * trabaja mientras se codifica el cuadro actual. Entrega cuadros decodificados (VideoSample)
 * sin convertirlos a imagen: se dibujan directo en el lienzo de salida.
 */
class ClipReader {
  private current: VideoSample | null = null;
  private next: VideoSample | null = null;
  private pending: Promise<IteratorResult<VideoSample, void>> | null;

  constructor(private readonly it: AsyncGenerator<VideoSample, void, unknown>) {
    this.pending = it.next();
  }

  static open(sink: VideoSampleSink, from: number, to: number): ClipReader {
    return new ClipReader(sink.samples(from, to));
  }

  /** Cuadro que se ve en `time` (segundos del archivo). */
  async frameAt(time: number): Promise<VideoSample | null> {
    for (;;) {
      if (!this.next && this.pending) {
        const result = await this.pending;
        this.pending = null;
        if (!result.done) {
          this.next = result.value;
          this.pending = this.it.next(); // el siguiente se decodifica mientras tanto
        }
      }
      // El primer cuadro se muestra aunque empiece un poco después del punto pedido.
      if (this.next && (this.next.timestamp <= time + 1e-6 || !this.current)) {
        this.current?.close();
        this.current = this.next;
        this.next = null;
        continue;
      }
      return this.current;
    }
  }

  async close(): Promise<void> {
    this.current?.close();
    this.next?.close();
    const pending = this.pending;
    this.pending = null;
    const result = await pending?.catch(() => null);
    if (result && !result.done) result.value.close();
    await this.it.return();
  }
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
  const renderer = new Renderer2D(canvas, options.getImage, true);
  renderer.setResolution(width, height);

  const output = new Output({ format, target: new BufferTarget() });
  const videoSource = new CanvasSource(canvas, {
    codec,
    bitrate: QUALITY_HIGH,
    keyFrameInterval: 1,
    // Modo "tiempo real": el codificador del teléfono no busca la compresión perfecta de cada
    // cuadro y va bastante más rápido; con el bitrate fijo la calidad casi no cambia.
    latencyMode: 'realtime',
  });
  output.addVideoTrack(videoSource, { frameRate: fps });

  // Audio: solo si algún clip suena. AAC en MP4 (Opus como alternativa).
  const resolveAudio: AudioResolver = options.resolveAudio ?? resolve;
  const hasAudio = audioItems(comp).some((it) => resolveAudio(it.sourceId)?.audio);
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
  // Las fuentes descargables tienen que estar listas antes del primer cuadro.
  await loadFonts(comp.overlays.flatMap((o) => (o.kind === 'text' ? [o.font] : [])));
  await output.start();
  let audioUntil = 0; // hasta dónde se ha codificado el audio

  const totalFrames = Math.max(1, Math.round(comp.duration * fps));
  // Un lector por clip visible (dos durante una transición).
  const readers = new Map<string, ClipReader>();
  const reader = (clip: CompositionClip) => {
    let r = readers.get(clip.id);
    if (!r) {
      const source = resolve(clip.sourceId);
      if (!source) throw new Error('Falta un archivo del proyecto.');
      r = ClipReader.open(source.samples, clip.in, clip.out);
      readers.set(clip.id, r);
    }
    return r;
  };
  // Capas de video: un lector por capa visible (con el archivo original, como los clips).
  const overlayFrames = new Map<string, VideoSample>();
  renderer.setVideoFrames((id) => overlayFrames.get(id));
  const overlayReader = (o: VideoOverlay) => {
    const key = `capa:${o.id}`;
    let r = readers.get(key);
    if (!r) {
      const source = resolve(o.videoId);
      if (!source) throw new Error('Falta un archivo del proyecto.');
      r = ClipReader.open(source.samples, o.in, o.in + o.duration);
      readers.set(key, r);
    }
    return r;
  };
  const closeAll = async () => {
    await Promise.all([...readers.values()].map((r) => r.close().catch(() => {})));
    readers.clear();
  };

  try {
    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) throw new ExportCancelledError();

      const t = i / fps;
      // Antes de los cuadros de un bloque nuevo, se codifica el audio de ese bloque.
      if (audioSource && t >= audioUntil - 1e-9 && audioUntil < comp.duration) {
        const to = Math.min(comp.duration, audioUntil + CHUNK_SECONDS);
        await audioSource.add(await mixAudio(comp, resolveAudio, audioUntil, to));
        audioUntil = to;
      }
      const visible = overlaysAt(comp.overlays, t);
      renderer.setOverlays(visible, t);
      const hit = activeAt(comp, t);
      const videos = visible.filter((o): o is VideoOverlay => o.kind === 'video');

      // Los clips y capas que ya no se ven liberan su decodificador.
      for (const [id, r] of readers) {
        if (id !== hit?.main.id && id !== hit?.prev?.id && !videos.some((o) => id === `capa:${o.id}`)) {
          readers.delete(id);
          await r.close();
        }
      }

      // Los cuadros de las capas de video (el lector los cierra al avanzar).
      overlayFrames.clear();
      for (const o of videos) {
        const frame = await overlayReader(o).frameAt(videoOverlayTime(o, t));
        if (frame) overlayFrames.set(o.id, frame);
      }

      if (!hit) {
        // Después del último clip (quedan capas de texto/imagen): fondo negro.
        renderer.clear();
      } else {
        const b = await reader(hit.main).frameAt(hit.mainTime);
        const a = hit.prev ? await reader(hit.prev).frameAt(hit.prevTime!) : null;
        const lb = b ? { frame: b, filter: hit.main.filter } : null;
        const la = a ? { frame: a, filter: hit.prev!.filter } : null;
        if (la && lb) renderer.render({ a: la, b: lb, transition: hit.transition, progress: hit.progress });
        else if (lb ?? la) renderer.render({ a: (lb ?? la)! });
        else renderer.clear();
      }

      await videoSource.add(t, 1 / fps);
      onProgress?.((i + 1) / totalFrames);
    }

    await closeAll();
    await output.finalize();
  } catch (err) {
    await closeAll();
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
