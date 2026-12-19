// SPDX-License-Identifier: GPL-3.0-or-later
import { AudioSource, SourcePool, type AudioProvider } from '@/engine';
import { useProjectStore } from './store';

/** Archivos abiertos del proyecto (uno por medio importado), compartidos por todas las features. */
export const sourcePool = new SourcePool();

/**
 * Imágenes importadas. Se guardan como <img> (y no como ImageBitmap): si el iPhone se queda
 * corto de memoria puede descartar la imagen decodificada, y un <img> el navegador lo vuelve
 * a decodificar solo; un ImageBitmap descartado se dibuja en blanco.
 */
export const imagePool = new Map<string, HTMLImageElement | HTMLCanvasElement>();
/** Lado mayor con el que se guardan las imágenes de las capas (alcanza para exportar a 1080p). */
const IMAGE_MAX = 2048;

/** Abre una imagen (foto, logo, sticker) y genera su miniatura. */
export async function loadImage(id: string, file: File): Promise<{ width: number; height: number; thumbnail: string }> {
  const img = new Image();
  img.decoding = 'async';
  const url = URL.createObjectURL(file);
  img.src = url;
  await img.decode();
  // width/height fijos = tamaño original (los usa el motor para el tamaño de la capa)
  const { naturalWidth: width, naturalHeight: height } = img;
  img.width = width;
  img.height = height;
  const big = Math.max(width, height);
  if (big > IMAGE_MAX) {
    // Una foto del celular (4032×3024) ocupa ~48 MB ya decodificada y se redibuja en cada
    // cuadro: se guarda una copia reducida (se ve igual hasta 1080p y pesa la cuarta parte).
    const k = IMAGE_MAX / big;
    const small = document.createElement('canvas');
    small.width = Math.max(1, Math.round(img.naturalWidth * k));
    small.height = Math.max(1, Math.round(img.naturalHeight * k));
    small.getContext('2d')?.drawImage(img, 0, 0, small.width, small.height);
    imagePool.set(id, small);
  } else {
    imagePool.set(id, img);
  }

  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = Math.max(1, Math.round((160 * img.naturalHeight) / img.naturalWidth));
  canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
  const thumbnail = canvas.toDataURL('image/jpeg', 0.75);
  canvas.width = canvas.height = 0;
  if (big > IMAGE_MAX) {
    img.src = '';
    URL.revokeObjectURL(url);
  }
  return { width, height, thumbnail };
}

/** Archivos de audio importados (música, efectos). */
export const audioPool = new Map<string, AudioSource>();

export async function loadAudio(id: string, file: File): Promise<AudioSource> {
  const source = await AudioSource.open(file);
  audioPool.set(id, source);
  return source;
}

/** Para el motor: audio de un medio (de un video o de un archivo de audio). */
export const resolveAudio = (id: string): AudioProvider | undefined => sourcePool.get(id) ?? audioPool.get(id);

/** Para el motor: imagen de una capa por su id de medio. */
export const getImage = (id: string) => imagePool.get(id);

const waveformsRequested = new Set<string>();

/**
 * Calcula la forma de onda de un medio la primera vez que se necesita mostrarla.
 * Decodifica todo el audio del archivo, así que no se hace al importar (en el celular no se usa).
 */
export function ensureWaveform(mediaId: string): void {
  if (waveformsRequested.has(mediaId)) return;
  const source = sourcePool.get(mediaId) ?? audioPool.get(mediaId);
  if (!source || ('hasAudio' in source.info && !source.info.hasAudio)) return;
  waveformsRequested.add(mediaId);
  void source.waveform().then((waveform) => {
    if (waveform) useProjectStore.getState().updateMedia(mediaId, { waveform });
  });
}

/**
 * Avisos de copia liviana lista (id del medio y su archivo): el guardado de proyectos la
 * copia al almacenamiento para no tener que volver a crearla al reabrir.
 */
export const proxyListeners = new Set<(mediaId: string, blob: Blob) => void>();

/** Cierra todos los archivos abiertos del proyecto (al cambiar de proyecto). */
export function releaseAllSources(ids: string[]): void {
  for (const id of ids) sourcePool.release(id);
  imagePool.clear();
  for (const source of audioPool.values()) source.dispose();
  audioPool.clear();
  waveformsRequested.clear();
}
