// SPDX-License-Identifier: GPL-3.0-or-later
/** Transiciones entre dos clips seguidos de la pista principal. */

export type TransitionType = 'fade' | 'black' | 'slide' | 'wipe' | 'zoom';

export interface Transition {
  type: TransitionType;
  /** Duración en segundos (los dos clips se superponen ese tiempo). */
  duration: number;
}

export const TRANSITION_TYPES: { id: TransitionType; label: string }[] = [
  { id: 'fade', label: 'Fundido' },
  { id: 'black', label: 'A negro' },
  { id: 'slide', label: 'Deslizar' },
  { id: 'wipe', label: 'Barrido' },
  { id: 'zoom', label: 'Zoom' },
];

export const MIN_TRANSITION = 0.2;
export const MAX_TRANSITION = 2;
export const DEFAULT_TRANSITION = 0.6;

/** Suaviza el avance (empieza y termina lento). */
export const ease = (p: number) => {
  const x = Math.min(1, Math.max(0, p));
  return x * x * (3 - 2 * x);
};
