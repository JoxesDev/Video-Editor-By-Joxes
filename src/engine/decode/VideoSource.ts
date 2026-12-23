// SPDX-License-Identifier: GPL-3.0-or-later
import {
  ALL_FORMATS,
  AudioBufferSink,
  BlobSource,
  CanvasSink,
  Input,
  VideoSampleSink,
  type InputAudioTrack,
  type InputVideoTrack,
} from 'mediabunny';

export interface VideoInfo {
  duration: number; // segundos
  width: number;
  height: number;
  codec: string | null;
  /** El archivo tiene audio que el navegador puede decodificar. */
  hasAudio: boolean;
  /** Cuadros por segundo aproximados (por ejemplo 29.97, 30 o 60). */
  fps: number;
}

/** Error que indica que el archivo necesita el camino de respaldo (FFmpeg.wasm). */
export class UnsupportedMediaError extends Error {}

/** Puntos por segundo de las formas de onda. */
export const WAVEFORM_RATE = 40;

/** Tamaño máximo de los frames de previsualización, acostados o parados (los videos 4K se reducen). */
const PREVIEW_MAX = { long: 1280, short: 720 };

/**
 * Fuente de video basada en Mediabunny + WebCodecs (camino rápido).
 * Abre un archivo local y entrega frames ya dibujados en canvases.
 */
export class VideoSource {
  private canvasSink: CanvasSink | null = null;
  /** Lienzos que entregó el CanvasSink (para liberarlos a mano, ver releaseFrames). */
  private readonly canvases = new Set<HTMLCanvasElement | OffscreenCanvas>();

  private constructor(
    private readonly input: Input,
    readonly info: VideoInfo,
    private readonly track: InputVideoTrack,
    /**
     * Cuadros decodificados sin convertir a imagen, para la reproducción: así se pueden
     * descartar los atrasados sin el costo de convertirlos.
     */
    readonly samples: VideoSampleSink,
    /** Audio decodificado del archivo (null si no tiene o no se puede decodificar). */
    readonly audio: AudioBufferSink | null,
  ) {}

  static async open(file: Blob): Promise<VideoSource> {
    const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });

    let track: InputVideoTrack | null;
    try {
      track = await input.getPrimaryVideoTrack();
    } catch {
      throw new UnsupportedMediaError('Formato de contenedor no soportado.');
    }
    if (!track) throw new UnsupportedMediaError('El archivo no tiene pista de video.');
    if (!(await track.canDecode())) {
      throw new UnsupportedMediaError(`El navegador no puede decodificar el códec "${track.codec}".`);
    }

    // El audio es opcional: si falta o no se puede decodificar, el clip queda mudo.
    let audioTrack: InputAudioTrack | null = null;
    try {
      audioTrack = await input.getPrimaryAudioTrack();
      if (audioTrack && !(await audioTrack.canDecode())) audioTrack = null;
    } catch {
      audioTrack = null;
    }

    const info: VideoInfo = {
      duration: await input.computeDuration(),
      width: track.displayWidth,
      height: track.displayHeight,
      codec: track.codec,
      hasAudio: !!audioTrack,
      // Se estima con los primeros cuadros: rápido y suficiente para sugerir los fps al exportar.
      fps: await track
        .computePacketStats(120)
        .then((st) => st.averagePacketRate)
        .catch(() => 30),
    };

    const audio = audioTrack ? new AudioBufferSink(audioTrack) : null;
    return new VideoSource(input, info, track, new VideoSampleSink(track), audio);
  }

  /**
   * El cuadro en `time` (segundos del archivo) dibujado en un lienzo, para los saltos (seek) y
   * las miniaturas. El lienzo se reutiliza en los pedidos siguientes: copiarlo si hay que
   * guardarlo.
   */
  async frameAt(time: number): Promise<HTMLCanvasElement | OffscreenCanvas | null> {
    const frame = await this.sink().getCanvas(time);
    if (!frame) return null;
    this.canvases.add(frame.canvas);
    return frame.canvas;
  }

  /**
   * Libera los lienzos de los saltos (hasta 2 de 1280×720, unos 7 MB). Se usa cuando el video
   * ya no se muestra desde este archivo (por ejemplo, porque ya tiene su copia liviana): en el
   * iPhone, Safari tiene un límite de memoria para todos los lienzos de la página.
   */
  releaseFrames(): void {
    for (const c of this.canvases) c.width = c.height = 0;
    this.canvases.clear();
    this.canvasSink = null;
  }

  private sink(): CanvasSink {
    if (this.canvasSink) return this.canvasSink;
    const { info } = this;
    const scale = Math.min(
      1,
      PREVIEW_MAX.long / Math.max(info.width, info.height),
      PREVIEW_MAX.short / Math.min(info.width, info.height),
    );
    // Reutiliza 2 canvases en vez de crear uno nuevo por cada salto: al deslizar la línea de
    // tiempo se piden decenas por segundo, y en iPhone esa memoria nueva constante puede hacer
    // que el sistema cierre la página.
    this.canvasSink = new CanvasSink(this.track, {
      width: Math.round((info.width * scale) / 2) * 2,
      height: Math.round((info.height * scale) / 2) * 2,
      fit: 'fill',
      poolSize: 2,
    });
    return this.canvasSink;
  }

  /** Miniatura JPEG (data URL) para la biblioteca y los clips de la línea de tiempo. */
  async thumbnail(width = 160): Promise<string | null> {
    const frame = await this.frameAt(Math.min(0.5, this.info.duration / 2));
    if (!frame) return null;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = Math.round((width * this.info.height) / this.info.width);
    canvas.getContext('2d')?.drawImage(frame, 0, 0, canvas.width, canvas.height);
    const url = canvas.toDataURL('image/jpeg', 0.7);
    canvas.width = canvas.height = 0;
    return url;
  }

  /**
   * Forma de onda del audio: el pico de volumen (0–1) en cada intervalo de 1/perSecond s.
   * Devuelve null si el archivo no tiene audio.
   */
  async waveform(perSecond = WAVEFORM_RATE): Promise<Float32Array | null> {
    return this.audio ? computeWaveform(this.audio, this.info.duration, perSecond) : null;
  }

  dispose(): void {
    this.releaseFrames();
    this.input.dispose();
  }
}

/** Picos de volumen (`perSecond` por segundo) para dibujar la forma de onda. */
export async function computeWaveform(
  sink: AudioBufferSink,
  duration: number,
  perSecond = WAVEFORM_RATE,
): Promise<Float32Array> {
  const peaks = new Float32Array(Math.ceil(duration * perSecond));
  for await (const { buffer, timestamp } of sink.buffers()) {
    const data = buffer.getChannelData(0);
    const rate = buffer.sampleRate;
    // Se mira 1 de cada 32 muestras: suficiente para dibujar y mucho más rápido.
    for (let i = 0; i < data.length; i += 32) {
      const index = Math.floor((timestamp + i / rate) * perSecond);
      if (index < 0 || index >= peaks.length) continue;
      const v = Math.abs(data[i]);
      if (v > peaks[index]) peaks[index] = v;
    }
  }
  return peaks;
}
