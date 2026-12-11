// SPDX-License-Identifier: GPL-3.0-or-later
import { SourcePool } from '@/engine';
import { useProjectStore } from './store';

/** Archivos abiertos del proyecto (uno por medio importado), compartidos por todas las features. */
export const sourcePool = new SourcePool();

/** Imágenes importadas, ya decodificadas para dibujarlas rápido en cada cuadro. */
export const imagePool = new Map<string, ImageBitmap>();

/** Abre una imagen (foto, logo, sticker) y genera su miniatura. */
export async function loadImage(id: string, file: File): Promise<{ width: number; height: number; thumbnail: string }> {
  const bitmap = await createImageBitmap(file);
  imagePool.set(id, bitmap);
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = Math.max(1, Math.round((160 * bitmap.height) / bitmap.width));
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return { width: bitmap.width, height: bitmap.height, thumbnail: canvas.toDataURL('image/png') };
}

/** Para el motor: imagen de una capa por su id de medio. */
export const getImage = (id: string) => imagePool.get(id);

const waveformsRequested = new Set<string>();

/**
 * Calcula la forma de onda de un medio la primera vez que se necesita mostrarla.
 * Decodifica todo el audio del archivo, así que no se hace al importar (en el celular no se usa).
 */
export function ensureWaveform(mediaId: string): void {
  if (waveformsRequested.has(mediaId)) return;
  const source = sourcePool.get(mediaId);
  if (!source?.info.hasAudio) return;
  waveformsRequested.add(mediaId);
  void source.waveform().then((waveform) => {
    if (waveform) useProjectStore.getState().updateMedia(mediaId, { waveform });
  });
}
