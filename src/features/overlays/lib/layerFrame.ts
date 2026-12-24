// SPDX-License-Identifier: GPL-3.0-or-later
import { videoOverlayTime } from '@/engine';
import { getImage, overlayEnd, sourcePool, type ImageOverlay, type VideoOverlay } from '@/features/project';

const FRAME_MAX = 640;

/**
 * Lo que muestra una capa en el instante `t`, sin filtro ni chroma key (los colores originales),
 * en un lienzo chico propio. Si `t` está fuera de la capa, se usa su instante más cercano.
 */
export async function layerFrame(o: ImageOverlay | VideoOverlay, t: number): Promise<HTMLCanvasElement | null> {
  const time = Math.max(o.start, Math.min(overlayEnd(o) - 0.05, t));
  const src = o.kind === 'image' ? getImage(o.imageId) : await sourcePool.preview(o.videoId)?.frameAt(videoOverlayTime(o, time));
  if (!src?.width) return null;
  const k = Math.min(1, FRAME_MAX / Math.max(src.width, src.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(src.width * k));
  canvas.height = Math.max(1, Math.round(src.height * k));
  canvas.getContext('2d', { willReadFrequently: true })!.drawImage(src, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export const pixelsOf = (canvas: HTMLCanvasElement): ImageData =>
  canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
