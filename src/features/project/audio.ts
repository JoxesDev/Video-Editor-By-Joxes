// SPDX-License-Identifier: GPL-3.0-or-later
/** Pista de audio: música, efectos o voz, ubicados libremente en la línea de tiempo. */

export interface AudioClip {
  id: string;
  mediaId: string;
  /** Dónde empieza en la línea de tiempo. */
  start: number;
  /** Parte del archivo que suena. */
  in: number;
  out: number;
  volume: number;
  /** Subida al empezar y bajada al terminar, en segundos. */
  fadeIn: number;
  fadeOut: number;
}

export const MIN_AUDIO = 0.2;
export const MAX_FADE = 5;

export const audioDuration = (a: AudioClip) => a.out - a.in;
export const audioEnd = (a: AudioClip) => a.start + audioDuration(a);

/** Reparte los clips de audio en filas para que no se encimen. */
export function audioLanes(clips: AudioClip[]): { lane: Map<string, number>; count: number } {
  const lane = new Map<string, number>();
  const ends: number[] = [];
  for (const a of [...clips].sort((x, y) => x.start - y.start)) {
    let i = ends.findIndex((e) => e <= a.start + 1e-6);
    if (i < 0) {
      i = ends.length;
      ends.push(0);
    }
    ends[i] = audioEnd(a);
    lane.set(a.id, i);
  }
  return { lane, count: ends.length };
}
