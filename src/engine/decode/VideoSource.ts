// SPDX-License-Identifier: GPL-3.0-or-later
import { ALL_FORMATS, BlobSource, CanvasSink, Input, type InputVideoTrack } from 'mediabunny';

export interface VideoInfo {
  duration: number; // segundos
  width: number;
  height: number;
  codec: string | null;
}

/** Error que indica que el archivo necesita el camino de respaldo (FFmpeg.wasm). */
export class UnsupportedMediaError extends Error {}

/**
 * Fuente de video basada en Mediabunny + WebCodecs (camino rápido).
 * Abre un archivo local y entrega frames ya dibujados en canvases.
 */
export class VideoSource {
  private constructor(
    private readonly input: Input,
    private readonly track: InputVideoTrack,
    readonly info: VideoInfo,
    readonly sink: CanvasSink,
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

    const info: VideoInfo = {
      duration: await input.computeDuration(),
      width: track.displayWidth,
      height: track.displayHeight,
      codec: track.codec,
    };
    // poolSize reutiliza canvases para no crear uno nuevo por cada frame.
    const sink = new CanvasSink(track, { poolSize: 2 });
    return new VideoSource(input, track, info, sink);
  }

  get trackId(): number {
    return this.track.id;
  }

  dispose(): void {
    this.input.dispose();
  }
}
