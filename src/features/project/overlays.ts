// SPDX-License-Identifier: GPL-3.0-or-later
// Capas de texto, imagen y video: valores por defecto y distribución en filas de la línea de tiempo.
import { coverScale, effectDef, type CompositionOverlay, type EffectId, type EffectOverlay, type ImageOverlay, type TextOverlay, type VideoInfo, type VideoOverlay } from '@/engine';

export type Overlay = CompositionOverlay;
export type { EffectOverlay, ImageOverlay, TextOverlay, VideoOverlay };

/** Duración mínima de una capa, en segundos. */
export const MIN_OVERLAY = 0.2;
export const DEFAULT_OVERLAY_DURATION = 3;

export const TEXT_COLORS = ['#ffffff', '#000000', '#facc15', '#f97316', '#ef4444', '#ec4899', '#8b5cf6', '#22d3ee', '#22c55e'];

export function newTextOverlay(id: string, start: number): TextOverlay {
  return {
    id,
    kind: 'text',
    start,
    duration: DEFAULT_OVERLAY_DURATION,
    x: 0.5,
    y: 0.5,
    scale: 1,
    opacity: 1,
    text: 'Tu texto',
    font: 'sans',
    color: '#ffffff',
    bold: true,
    italic: false,
    align: 'center',
    stroke: { enabled: false, color: '#000000', width: 0.12 },
    // Sombra suave por defecto para que el texto se lea sobre cualquier imagen
    shadow: { enabled: true, color: '#000000', opacity: 0.55, distance: 0.06, angle: 60, blur: 0 },
    glow: { enabled: false, color: '#22d3ee', size: 0.4, intensity: 0.8 },
    bg: { enabled: false, color: '#000000', opacity: 0.6, radius: 0.25, padding: 0.35 },
    blend: 'normal',
    anim: {},
  };
}

export function newImageOverlay(id: string, imageId: string, start: number): ImageOverlay {
  return { id, kind: 'image', imageId, start, duration: DEFAULT_OVERLAY_DURATION, x: 0.5, y: 0.5, scale: 1, opacity: 1 };
}

/** Capa de video: dura todo el video (se acorta desde sus bordes) y suena con su volumen original. */
export function newVideoOverlay(id: string, videoId: string, start: number, info: VideoInfo): VideoOverlay {
  return {
    id,
    kind: 'video',
    videoId,
    in: 0,
    aspect: info.width > 0 && info.height > 0 ? info.width / info.height : 16 / 9,
    volume: info.hasAudio ? 1 : 0,
    start,
    duration: Math.max(MIN_OVERLAY, info.duration),
    x: 0.5,
    y: 0.5,
    scale: 1,
    opacity: 1,
    blend: 'normal',
    anim: {},
  };
}

/** Efecto de video: 3 s, intensidad media y velocidad normal. */
export function newEffectOverlay(id: string, effect: EffectId, start: number): EffectOverlay {
  return { id, kind: 'effect', effect, intensity: 0.7, speed: 1, start, duration: DEFAULT_OVERLAY_DURATION, x: 0.5, y: 0.5, scale: 1, opacity: 1 };
}

/**
 * Al cambiar el formato del lienzo: una imagen o un video que cubría todo el cuadro (un fondo)
 * lo sigue cubriendo. Las demás capas quedan igual (su posición es relativa al lienzo).
 * `mediaRatio`: ancho/alto de la imagen de la capa, si se conoce.
 */
export function refitOverlay(o: Overlay, from: number, to: number, mediaRatio?: number): Overlay {
  if (o.kind !== 'image' && o.kind !== 'video') return o;
  const ratio = o.kind === 'video' ? o.aspect : mediaRatio;
  if (!ratio) return o;
  // Tamaño respecto del mínimo que cubre el lienzo; descentrada, tiene que sobrar para tapar.
  const before = coverScale(o.kind, ratio, from);
  const size = o.scale / before;
  const width = size * Math.max(1, ratio / from);
  const height = size * Math.max(1, from / ratio);
  const covers = width / 2 >= Math.abs(o.x - 0.5) + 0.49 && height / 2 >= Math.abs(o.y - 0.5) + 0.49;
  return covers ? { ...o, scale: size * coverScale(o.kind, ratio, to) } : o;
}

export const overlayEnd = (o: Overlay) => o.start + o.duration;

/**
 * Reparte las capas en filas para que no se encimen en la línea de tiempo
 * (la primera fila libre en la que quepa, ordenadas por inicio). Los efectos van en sus
 * propias filas, arriba de las demás capas (como su propia pista).
 */
export function overlayLanes(overlays: Overlay[]): { lane: Map<string, number>; count: number } {
  const lane = new Map<string, number>();
  const place = (list: Overlay[], offset: number): number => {
    const laneEnds: number[] = [];
    for (const o of [...list].sort((a, b) => a.start - b.start)) {
      let i = laneEnds.findIndex((end) => end <= o.start + 1e-6);
      if (i < 0) i = laneEnds.push(0) - 1;
      laneEnds[i] = overlayEnd(o);
      lane.set(o.id, offset + i);
    }
    return laneEnds.length;
  };
  const effects = place(overlays.filter((o) => o.kind === 'effect'), 0);
  const others = place(overlays.filter((o) => o.kind !== 'effect'), effects);
  return { lane, count: effects + others };
}

/** Texto corto para mostrar una capa en la línea de tiempo o en listas. */
export function overlayLabel(o: Overlay): string {
  if (o.kind === 'effect') return effectDef(o.effect)?.label ?? 'Efecto';
  return o.kind === 'text' ? o.text.split('\n')[0] || 'Texto' : o.kind === 'video' ? 'Video' : 'Imagen';
}

/** Nombre del tipo de capa. */
export function overlayKindLabel(o: Overlay): string {
  return o.kind === 'text' ? 'Texto' : o.kind === 'video' ? 'Video' : o.kind === 'effect' ? 'Efecto' : 'Imagen';
}
