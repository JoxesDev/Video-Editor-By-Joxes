// SPDX-License-Identifier: GPL-3.0-or-later
// Lógica pura de la pista principal (sin React ni estado): fácil de probar.
import { audioEnd, type AudioClip } from './audio';
import { MIN_TRANSITION, type Composition, type FilterSettings, type Transition, type VideoFit } from '@/engine';
import { overlayEnd, type Overlay } from './overlays';

/** Cuánto dura una imagen o un fondo al agregarlo al video principal, en segundos. */
export const DEFAULT_STILL_DURATION = 3;

/** Duración mínima de un clip, en segundos. */
export const MIN_CLIP = 0.1;

/** Un clip de la pista principal. `in`/`out` son tiempos dentro del archivo original. */
export interface Clip {
  id: string;
  mediaId: string;
  in: number;
  out: number;
  /** Volumen del audio original: 1 = 100 %, 0 = silenciado, hasta 2 = 200 %. */
  volume: number;
  /** Velocidad: 1 = normal, 0.5 = cámara lenta, 2 = el doble de rápido. */
  speed?: number;
  /** Al cambiar la velocidad, conservar el tono del sonido (por defecto, sí). */
  keepPitch?: boolean;
  /** Filtro de color (sin filtro si falta). */
  filter?: FilterSettings;
  /** Transición desde el clip anterior (no aplica al primer clip). */
  transition?: Transition;
  /** Clip fijo: una imagen o un fondo en vez de un video. Se puede alargar sin límite. */
  still?: boolean;
  /** Ajuste propio al lienzo (los fondos siempre lo llenan); si falta, el del proyecto. */
  fit?: VideoFit;
}

export const MAX_VOLUME = 2;
export const SPEED_OPTIONS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4];

/** Clip con su posición calculada en la línea de tiempo. */
export interface PlacedClip extends Clip {
  start: number;
  end: number;
  /** Duración real de la transición de entrada (0 si no tiene): el clip empieza ese tiempo antes. */
  transitionDuration: number;
}

export const clipDuration = (clip: Clip) => (clip.out - clip.in) / (clip.speed ?? 1);

/**
 * Pista "magnética" (como la principal de CapCut): los clips van uno tras otro, sin huecos.
 * La posición de cada clip se deduce del orden y de la duración de los anteriores.
 */
export function layoutClips(clips: Clip[]): PlacedClip[] {
  let end = 0;
  let prevLen = 0;
  return clips.map((clip, i) => {
    const len = clipDuration(clip);
    // Con transición, el clip se superpone al anterior (como en CapCut): el video se acorta.
    // Nunca más de la mitad de cualquiera de los dos clips.
    let d = i > 0 && clip.transition ? Math.min(clip.transition.duration, prevLen / 2, len / 2) : 0;
    if (d < MIN_TRANSITION / 2) d = 0;
    const start = Math.max(0, end - d);
    end = start + len;
    prevLen = len;
    return { ...clip, start, end, transitionDuration: d };
  });
}

export function totalDuration(clips: Clip[]): number {
  return layoutClips(clips).at(-1)?.end ?? 0;
}

export function clipAtTime(placed: PlacedClip[], t: number): PlacedClip | undefined {
  return placed.find((c) => t >= c.start && t < c.end);
}

/**
 * Clip que se dividiría en `t`: el seleccionado si el cursor está dentro de él;
 * si no, el que está bajo el cursor. Debe quedar al menos MIN_CLIP a cada lado.
 */
export function findSplitTarget(
  placed: PlacedClip[],
  selectedId: string | null,
  t: number,
): PlacedClip | undefined {
  const fits = (c: PlacedClip) => t - c.start >= MIN_CLIP && c.end - t >= MIN_CLIP;
  const selected = placed.find((c) => c.id === selectedId);
  if (selected && fits(selected)) return selected;
  const under = clipAtTime(placed, t);
  return under && fits(under) ? under : undefined;
}

/** Divide el clip `id` en el tiempo `t` de la línea de tiempo. Devuelve null si no se puede. */
export function splitClip(
  clips: Clip[],
  id: string,
  t: number,
  newId: string,
): { clips: Clip[]; rightId: string } | null {
  const placed = layoutClips(clips);
  const index = placed.findIndex((c) => c.id === id);
  const target = placed[index];
  if (!target || t - target.start < MIN_CLIP || target.end - t < MIN_CLIP) return null;

  const cut = target.in + (t - target.start) * (target.speed ?? 1);
  const { start: _s, end: _e, transitionDuration: _d, ...base } = target;
  const left: Clip = { ...base, out: cut };
  // La transición de entrada queda en la primera parte; entre las dos partes, corte directo.
  const right: Clip = { ...base, id: newId, in: cut, transition: undefined };
  const next = [...clips];
  next.splice(index, 1, left, right);
  return { clips: next, rightId: newId };
}

/** Posición de la pista (0 = al principio) cuyo corte queda más cerca de `t`. */
export function nearestCut(clips: Clip[], t: number): number {
  let best = 0;
  let bestDistance = Math.abs(t);
  layoutClips(clips).forEach((c, i) => {
    const distance = Math.abs(c.end - t);
    if (distance < bestDistance) {
      best = i + 1;
      bestDistance = distance;
    }
  });
  return best;
}

/** Mueve un clip a otra posición de la pista. */
export function moveClip(clips: Clip[], id: string, toIndex: number): Clip[] {
  const from = clips.findIndex((c) => c.id === id);
  if (from < 0) return clips;
  const next = [...clips];
  const [clip] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(toIndex, next.length)), 0, clip);
  return next;
}

/** Recorta un clip respetando los límites del archivo y la duración mínima. */
export function trimClip(
  clips: Clip[],
  id: string,
  range: { in: number; out: number },
  mediaDuration: number,
): Clip[] {
  return clips.map((c) => {
    if (c.id !== id) return c;
    // Una imagen no tiene principio ni final: solo importa cuánto dura.
    if (c.still) return { ...c, in: 0, out: Math.max(MIN_CLIP, range.out - range.in) };
    const newIn = Math.max(0, Math.min(range.in, range.out - MIN_CLIP));
    const newOut = Math.min(mediaDuration, Math.max(range.out, newIn + MIN_CLIP));
    return { ...c, in: newIn, out: newOut };
  });
}

/** Convierte los clips del proyecto en la composición que entienden el reproductor y el exportador. */
export function buildComposition(clips: Clip[], overlays: Overlay[] = [], audioClips: AudioClip[] = []): Composition {
  const placed = layoutClips(clips);
  const videoEnd = placed.at(-1)?.end ?? 0;
  return {
    overlays,
    clips: placed.map((c) => ({
      id: c.id,
      sourceId: c.mediaId,
      start: c.start,
      in: c.in,
      out: c.out,
      volume: c.volume,
      speed: c.speed ?? 1,
      keepPitch: c.keepPitch,
      filter: c.filter ?? null,
      still: c.still,
      fit: c.fit,
      transition: c.transitionDuration > 0 ? { type: c.transition!.type, duration: c.transitionDuration } : null,
    })),
    audio: audioClips.map((a) => ({
      id: a.id,
      sourceId: a.mediaId,
      start: a.start,
      in: a.in,
      out: a.out,
      volume: a.volume,
      fadeIn: a.fadeIn,
      fadeOut: a.fadeOut,
      speed: a.speed ?? 1,
      fx: { keepPitch: a.keepPitch, pitch: a.pitch, eq: a.eq, voice: a.voice },
    })),
    // Si una capa o un audio termina después del último clip, el video dura hasta ahí (fondo negro).
    duration: Math.max(videoEnd, ...overlays.map(overlayEnd), ...audioClips.map(audioEnd)),
  };
}

/** Duración total del proyecto (clips, capas y audio). */
export function projectDuration(clips: Clip[], overlays: Overlay[], audioClips: AudioClip[] = []): number {
  return Math.max(totalDuration(clips), ...overlays.map(overlayEnd), ...audioClips.map(audioEnd), 0);
}
