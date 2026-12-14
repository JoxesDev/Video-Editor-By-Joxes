// SPDX-License-Identifier: GPL-3.0-or-later
import { BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, QUALITY_MEDIUM, ALL_FORMATS } from 'mediabunny';
import type { VideoInfo } from './VideoSource';

/** Lado corto de la copia liviana (540p: se ve nítida en la vista previa de un teléfono). */
export const PROXY_SHORT_SIDE = 540;
const PROXY_MAX_FPS = 30;

/**
 * ¿Conviene una copia liviana? Sí si el video es más grande que 720p o de más de 30 fps:
 * decodificarlo en tiempo real le cuesta demasiado a un teléfono.
 *
 * Una capa de video (video sobre video) se decodifica al mismo tiempo que el video principal
 * y se ve más chica: ahí conviene la copia desde más arriba de 540p (por ejemplo, un 720p).
 */
export function needsProxy(info: VideoInfo, forOverlay = false): boolean {
  const maxShortSide = forOverlay ? PROXY_SHORT_SIDE : 720;
  return Math.min(info.width, info.height) > maxShortSide || info.fps > PROXY_MAX_FPS + 5;
}

/**
 * Crea una copia liviana (540p, máx. 30 fps, un cuadro clave por segundo para saltar rápido)
 * que se usa solo para editar y para la vista previa. La exportación usa siempre el original.
 */
export async function createProxy(
  file: Blob,
  info: VideoInfo,
  onProgress?: (p: number) => void,
  signal?: AbortSignal,
): Promise<Blob> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  // Lados pares: los codificadores H.264 lo exigen.
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  const scale = Math.min(1, PROXY_SHORT_SIDE / Math.min(info.width, info.height));

  const conversion = await Conversion.init({
    input,
    output,
    video: {
      width: even(info.width * scale),
      height: even(info.height * scale),
      fit: 'fill',
      frameRate: info.fps > PROXY_MAX_FPS + 5 ? PROXY_MAX_FPS : undefined,
      codec: 'avc',
      quality: QUALITY_MEDIUM,
      keyFrameInterval: 1,
    },
    // El audio se copia tal cual (no se vuelve a codificar).
  });
  if (!conversion.isValid) throw new Error('No se pudo crear la copia liviana.');

  const abort = () => void conversion.cancel();
  signal?.addEventListener('abort', abort);
  conversion.onProgress = (p) => onProgress?.(p);
  try {
    await conversion.execute();
  } finally {
    signal?.removeEventListener('abort', abort);
  }
  return new Blob([target.buffer!], { type: 'video/mp4' });
}
