// SPDX-License-Identifier: GPL-3.0-or-later
// Cambiar la velocidad sin cambiar el tono, y el tono sin cambiar la velocidad.

/** Cola de muestras por canal. Las posiciones son absolutas desde el comienzo del sonido. */
export class SampleQueue {
  private data: Float32Array[] = [];
  /** Posición absoluta de data[0]. */
  private base = 0;
  end = 0;

  get channels(): number {
    return this.data.length;
  }

  push(channels: Float32Array[]): void {
    const n = channels[0].length;
    const used = this.end - this.base;
    if (!this.data.length) this.data = channels.map(() => new Float32Array(Math.max(16384, n * 2)));
    if (used + n > this.data[0].length) {
      const size = Math.max(this.data[0].length * 2, (used + n) * 2);
      this.data = this.data.map((d) => {
        const next = new Float32Array(size);
        next.set(d.subarray(0, used));
        return next;
      });
    }
    this.data.forEach((d, c) => d.set(channels[c] ?? channels[0], used));
    this.end += n;
  }

  /** Olvida lo anterior a `pos` (solo se mueve la memoria cuando vale la pena). */
  drop(pos: number): void {
    const n = Math.min(pos, this.end) - this.base;
    if (n < 8192) return;
    const used = this.end - this.base;
    for (const d of this.data) d.copyWithin(0, n, used);
    this.base += n;
  }

  /** Copia [from, from + out.length) en `out`; lo que no existe queda en silencio. */
  copy(channel: number, from: number, out: Float32Array): void {
    out.fill(0);
    const a = Math.max(from, this.base);
    const b = Math.min(from + out.length, this.end);
    if (b > a) out.set(this.data[channel].subarray(a - this.base, b - this.base), a - from);
  }
}

/**
 * Estira o encoge el sonido en el tiempo sin tocar su tono (WSOLA): toma trozos de 40 ms y, en
 * cada unión, busca cerca del punto ideal el lugar donde la onda calza mejor con la anterior.
 */
export class TimeStretch {
  /** Cuánto entrega cada paso. */
  readonly hop: number;
  private readonly overlap: number;
  private readonly search: number;
  private step = 0;
  /** Dónde continuaría naturalmente el trozo anterior. */
  private natural = 0;
  private readonly target: Float32Array;
  private readonly region: Float32Array;
  private readonly scratch: Float32Array;

  constructor(
    rate: number,
    /** Cuántas veces más rápido avanza (2 = dura la mitad). */
    private readonly tempo: number,
  ) {
    this.hop = Math.round(rate * 0.04);
    this.overlap = Math.round(rate * 0.015);
    this.search = Math.round(rate * 0.015);
    this.target = new Float32Array(this.overlap);
    this.region = new Float32Array(this.overlap + this.search * 2 + 1);
    this.scratch = new Float32Array(this.region.length);
  }

  /** Hasta dónde tiene que haber sonido en la cola para dar el próximo paso. */
  get needs(): number {
    return Math.max(this.nominal + this.search, this.natural) + this.hop + this.overlap;
  }

  private get nominal(): number {
    return Math.round(this.step * this.hop * this.tempo);
  }

  /** Mezcla los canales en uno para comparar. */
  private mono(input: SampleQueue, from: number, out: Float32Array): void {
    input.copy(0, from, out);
    if (input.channels < 2) return;
    const other = this.scratch.subarray(0, out.length);
    input.copy(1, from, other);
    for (let i = 0; i < out.length; i++) out[i] += other[i];
  }

  /** Parecido entre la continuación natural y el trozo que empieza en `lag` (−1 a 1). */
  private match(lag: number, stride: number): number {
    let dot = 0;
    let energy = 1e-9;
    for (let i = 0; i < this.overlap; i += stride) {
      const v = this.region[lag + i];
      dot += v * this.target[i];
      energy += v * v;
    }
    return dot / Math.sqrt(energy);
  }

  next(input: SampleQueue, output: SampleQueue): void {
    const nominal = this.nominal;
    let pos = nominal;
    if (this.step > 0) {
      const from = nominal - this.search;
      this.mono(input, this.natural, this.target);
      this.mono(input, from, this.region);
      // Primero a saltos y después fino alrededor del mejor.
      let best = this.search;
      let score = this.match(best, 4);
      for (let lag = Math.max(0, -from); lag <= this.search * 2; lag += 4) {
        const s = this.match(lag, 4);
        if (s > score) [best, score] = [lag, s];
      }
      const around = best;
      score = this.match(best, 1);
      for (let lag = Math.max(0, -from, around - 3); lag <= Math.min(this.search * 2, around + 3); lag++) {
        const s = this.match(lag, 1);
        if (s > score) [best, score] = [lag, s];
      }
      pos = from + best;
    }
    const chunk: Float32Array[] = [];
    const tail = new Float32Array(this.overlap);
    for (let c = 0; c < input.channels; c++) {
      const d = new Float32Array(this.hop);
      input.copy(c, pos, d);
      if (this.step > 0) {
        input.copy(c, this.natural, tail);
        for (let i = 0; i < this.overlap; i++) {
          const k = (i + 0.5) / this.overlap;
          d[i] = tail[i] * (1 - k) + d[i] * k;
        }
      }
      chunk.push(d);
    }
    output.push(chunk);
    this.natural = pos + this.hop;
    this.step++;
    input.drop(Math.min(this.natural, this.nominal - this.search));
  }
}

/** Cruces por cero a cada lado del filtro del remuestreo (más = más fiel y más lento). */
const ZEROS = 8;
const TABLE_STEP = 256;
/** sinc con ventana de Blackman: la forma del filtro, calculada una sola vez. */
const TABLE = (() => {
  const t = new Float32Array(ZEROS * TABLE_STEP + 2);
  for (let i = 0; i <= ZEROS * TABLE_STEP; i++) {
    const x = i / TABLE_STEP;
    const r = x / ZEROS;
    const sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
    t[i] = sinc * (0.42 + 0.5 * Math.cos(Math.PI * r) + 0.08 * Math.cos(2 * Math.PI * r));
  }
  return t;
})();

/** Lee la cola `ratio` veces más rápido: cambia el tono y la frecuencia de muestreo. */
export class Resampler {
  private done = 0;
  private readonly cutoff: number;
  private readonly reach: number;

  constructor(private readonly ratio: number) {
    // Al subir el tono, lo que no cabe se filtra (si no, se oye metálico).
    this.cutoff = Math.min(1, 0.95 / ratio);
    this.reach = Math.ceil(ZEROS / this.cutoff);
  }

  /** Hasta dónde tiene que haber sonido para entregar `frames` más. */
  needs(frames: number): number {
    return Math.ceil((this.done + frames) * this.ratio) + this.reach + 1;
  }

  read(input: SampleQueue, frames: number): Float32Array[] {
    const { ratio, cutoff, reach } = this;
    const first = Math.floor(this.done * ratio) - reach;
    const size = Math.ceil(frames * ratio) + reach * 2 + 2;
    const src = Array.from({ length: input.channels }, (_, c) => {
      const d = new Float32Array(size);
      input.copy(c, first, d);
      return d;
    });
    const out = src.map(() => new Float32Array(frames));
    if (ratio === 1) {
      out.forEach((d, c) => d.set(src[c].subarray(reach, reach + frames)));
    } else {
      const weights = new Float32Array(reach * 2);
      for (let i = 0; i < frames; i++) {
        const p = (this.done + i) * ratio - first;
        const start = Math.floor(p) - reach + 1;
        for (let k = 0; k < weights.length; k++) {
          const x = Math.abs(start + k - p) * cutoff * TABLE_STEP;
          const j = Math.floor(x);
          weights[k] = j >= ZEROS * TABLE_STEP ? 0 : (TABLE[j] + (TABLE[j + 1] - TABLE[j]) * (x - j)) * cutoff;
        }
        for (let c = 0; c < src.length; c++) {
          const d = src[c];
          let y = 0;
          for (let k = 0; k < weights.length; k++) y += d[start + k] * weights[k];
          out[c][i] = y;
        }
      }
    }
    this.done += frames;
    input.drop(Math.floor(this.done * ratio) - reach);
    return out;
  }
}
