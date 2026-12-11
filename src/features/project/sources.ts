// SPDX-License-Identifier: GPL-3.0-or-later
import { SourcePool } from '@/engine';
import { useProjectStore } from './store';

/** Archivos abiertos del proyecto (uno por medio importado), compartidos por todas las features. */
export const sourcePool = new SourcePool();

/**
 * Imágenes importadas. Se guardan como <img> (y no como ImageBitmap): si el iPhone se queda
 * corto de memoria puede descartar la imagen decodificada, y un <img> el navegador lo vuelve
 * a decodificar solo; un ImageBitmap descartado se dibuja en blanco.
 */
export const imagePool = new Map<string, HTMLImageElement>();

/** Abre una imagen (foto, logo, sticker) y genera su miniatura. */
export async function loadImage(id: string, file: File): Promise<{ width: number; height: number; thumbnail: string }> {
  const img = new Image();
  img.decoding = 'async';
  img.src = URL.createObjectURL(file);
  await img.decode();
  // width/height fijos = tamaño original (los usa el motor para el tamaño de la capa)
  img.width = img.naturalWidth;
  img.height = img.naturalHeight;
  imagePool.set(id, img);

  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = Math.max(1, Math.round((160 * img.naturalHeight) / img.naturalWidth));
  canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
  const thumbnail = canvas.toDataURL('image/jpeg', 0.75);
  canvas.width = canvas.height = 0;
  return { width: img.naturalWidth, height: img.naturalHeight, thumbnail };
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
