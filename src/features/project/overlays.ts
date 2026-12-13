// SPDX-License-Identifier: GPL-3.0-or-later
// Capas de texto e imagen: valores por defecto y distribución en filas de la línea de tiempo.
import type { CompositionOverlay, ImageOverlay, TextOverlay } from '@/engine';

export type Overlay = CompositionOverlay;
export type { ImageOverlay, TextOverlay };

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

export const overlayEnd = (o: Overlay) => o.start + o.duration;

/**
 * Reparte las capas en filas para que no se encimen en la línea de tiempo
 * (la primera fila libre en la que quepa, ordenadas por inicio).
 */
export function overlayLanes(overlays: Overlay[]): { lane: Map<string, number>; count: number } {
  const lane = new Map<string, number>();
  const laneEnds: number[] = [];
  for (const o of [...overlays].sort((a, b) => a.start - b.start)) {
    let i = laneEnds.findIndex((end) => end <= o.start + 1e-6);
    if (i < 0) i = laneEnds.push(0) - 1;
    laneEnds[i] = overlayEnd(o);
    lane.set(o.id, i);
  }
  return { lane, count: laneEnds.length };
}

/** Texto corto para mostrar una capa en la línea de tiempo o en listas. */
export function overlayLabel(o: Overlay): string {
  return o.kind === 'text' ? o.text.split('\n')[0] || 'Texto' : 'Imagen';
}
