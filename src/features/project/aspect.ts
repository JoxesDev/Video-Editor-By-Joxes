// SPDX-License-Identifier: GPL-3.0-or-later
// Relación de aspecto (formato) del lienzo del proyecto y tamaños que salen de ella.

import type { VideoFit } from '@/engine';

/** Los ids se guardan en los proyectos: no cambiarlos. */
export const ASPECTS = [
  { id: '16:9', ratio: 16 / 9, label: 'Horizontal', short: 'YouTube', use: 'YouTube, TV' },
  { id: '9:16', ratio: 9 / 16, label: 'Vertical', short: 'TikTok', use: 'TikTok, Reels, Shorts' },
  { id: '1:1', ratio: 1, label: 'Cuadrado', short: 'Cuadrado', use: 'Publicaciones' },
  { id: '4:5', ratio: 4 / 5, label: 'Retrato', short: 'Instagram', use: 'Feed de Instagram' },
  { id: '3:4', ratio: 3 / 4, label: 'Vertical clásico', short: 'Fotos', use: 'Fotos y feed' },
  { id: '4:3', ratio: 4 / 3, label: 'Clásico', short: 'Clásico', use: 'TV antigua, tablets' },
  { id: '21:9', ratio: 21 / 9, label: 'Cine', short: 'Cine', use: 'Pantalla ancha' },
] as const;

export type AspectId = (typeof ASPECTS)[number]['id'];
export const DEFAULT_ASPECT: AspectId = '16:9';

export const isAspect = (v: unknown): v is AspectId => ASPECTS.some((a) => a.id === v);
export const aspectRatio = (id: AspectId): number => ASPECTS.find((a) => a.id === id)!.ratio;

export type { VideoFit };
export const DEFAULT_FIT: VideoFit = 'contain';
export const isFit = (v: unknown): v is VideoFit => v === 'contain' || v === 'cover';

const even = (n: number) => Math.round(n / 2) * 2; // los códecs piden medidas pares

/**
 * Tamaño del lienzo para una calidad dada por su lado corto (720 → "720p"). El lado largo nunca
 * pasa del de 16:9 (1920 en 1080p), así ningún formato pide más memoria que el 1080p de siempre.
 */
export function canvasSize(id: AspectId, shortSide: number): { width: number; height: number } {
  const ratio = aspectRatio(id);
  const k = Math.max(ratio, 1 / ratio);
  const long = Math.min(shortSide * k, (shortSide * 16) / 9);
  const [l, s] = [even(long), even(long / k)];
  return ratio >= 1 ? { width: l, height: s } : { width: s, height: l };
}
