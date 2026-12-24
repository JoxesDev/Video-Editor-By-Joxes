// SPDX-License-Identifier: GPL-3.0-or-later
import { Biquad } from './dsp';

/** Bandas del ecualizador. Los valores del proyecto son decibeles, en este orden. */
export const EQ_BANDS = [
  { label: 'Graves', freq: 80 },
  { label: 'Medios bajos', freq: 300 },
  { label: 'Medios', freq: 1000 },
  { label: 'Medios altos', freq: 3500 },
  { label: 'Agudos', freq: 10000 },
] as const;

/** Cuánto se puede subir o bajar cada banda, en dB. */
export const EQ_RANGE = 12;

export type EqGains = number[];

export const EQ_PRESETS: { id: string; label: string; gains: EqGains }[] = [
  { id: 'flat', label: 'Normal', gains: [0, 0, 0, 0, 0] },
  { id: 'bass', label: 'Más graves', gains: [8, 4, 0, 0, 0] },
  { id: 'treble', label: 'Más agudos', gains: [0, 0, 0, 4, 8] },
  { id: 'voice', label: 'Voz clara', gains: [-8, -3, 2, 5, 2] },
  { id: 'warm', label: 'Cálido', gains: [3, 4, 0, -2, -5] },
  { id: 'smile', label: 'Fiesta', gains: [7, 1, -3, 2, 6] },
  { id: 'podcast', label: 'Pódcast', gains: [3, -2, 0, 4, 1] },
  { id: 'background', label: 'De fondo', gains: [2, -1, -7, -6, 0] },
];

export const isFlatEq = (gains?: EqGains) => !gains || gains.every((g) => !g);

export const eqPreset = (gains?: EqGains) =>
  isFlatEq(gains) ? EQ_PRESETS[0] : EQ_PRESETS.find((p) => p.gains.every((g, i) => g === gains![i]));

/** Filtros del ecualizador para un canal (las bandas en 0 no cuestan nada). */
export function eqFilters(gains: EqGains, rate: number): Biquad[] {
  return EQ_BANDS.flatMap(({ freq }, i) => {
    const db = Math.max(-EQ_RANGE, Math.min(EQ_RANGE, gains[i] ?? 0));
    if (!db) return [];
    const type = i === 0 ? 'lowshelf' : i === EQ_BANDS.length - 1 ? 'highshelf' : 'peak';
    return [new Biquad(type, rate, freq, type === 'peak' ? 0.9 : Math.SQRT1_2, db)];
  });
}
