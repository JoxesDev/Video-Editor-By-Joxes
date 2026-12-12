// SPDX-License-Identifier: GPL-3.0-or-later
/** Convierte lo que reconoce Whisper en subtítulos cortos, fáciles de leer. */

export interface Caption {
  start: number;
  end: number;
  text: string;
}

const MAX_CHARS = 42; // como en los subtítulos de TV: una línea que se lee de un vistazo
const MIN_DURATION = 0.6;

/**
 * Parte los segmentos largos en frases de hasta ~42 caracteres y reparte su tiempo según el
 * largo de cada parte (Whisper da tiempos por frase, no por palabra).
 */
export function toCaptions(segments: Caption[]): Caption[] {
  const out: Caption[] = [];
  for (const seg of segments) {
    const words = seg.text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    if (!words.length) continue;
    const parts: string[] = [];
    let line = '';
    for (const w of words) {
      const next = line ? `${line} ${w}` : w;
      if (next.length > MAX_CHARS && line) {
        parts.push(line);
        line = w;
      } else {
        line = next;
      }
      // Corta también después de un punto o coma si la línea ya es razonable.
      if (/[.?!,;:]$/.test(w) && line.length >= MAX_CHARS * 0.6) {
        parts.push(line);
        line = '';
      }
    }
    if (line) parts.push(line);

    const total = parts.reduce((n, p) => n + p.length, 0);
    let t = seg.start;
    for (const p of parts) {
      const d = ((seg.end - seg.start) * p.length) / total;
      out.push({ start: t, end: t + d, text: p });
      t += d;
    }
  }
  // Duración mínima para poder leerlos, sin pisar al siguiente.
  for (let i = 0; i < out.length; i++) {
    const c = out[i];
    const limit = out[i + 1]?.start ?? Infinity;
    if (c.end - c.start < MIN_DURATION) c.end = Math.min(limit, c.start + MIN_DURATION);
  }
  return out.filter((c) => c.end - c.start > 0.05);
}
