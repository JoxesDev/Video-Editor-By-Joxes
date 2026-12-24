// SPDX-License-Identifier: GPL-3.0-or-later
// Piezas básicas de procesamiento de sonido (sin Web Audio: funcionan igual en la vista previa y
// al exportar, y guardan su estado entre un trozo y el siguiente).

export type BiquadType = 'lowpass' | 'highpass' | 'bandpass' | 'peak' | 'lowshelf' | 'highshelf';

/** Filtro de segundo orden (fórmulas del "Audio EQ Cookbook" de R. Bristow-Johnson). */
export class Biquad {
  private readonly b0: number;
  private readonly b1: number;
  private readonly b2: number;
  private readonly a1: number;
  private readonly a2: number;
  private z1 = 0;
  private z2 = 0;

  constructor(type: BiquadType, rate: number, freq: number, q = Math.SQRT1_2, db = 0) {
    const w = (2 * Math.PI * Math.min(freq, rate * 0.45)) / rate;
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * q);
    const A = 10 ** (db / 40);
    const s = 2 * Math.sqrt(A) * alpha;
    let b: [number, number, number];
    let a: [number, number, number] = [1 + alpha, -2 * cos, 1 - alpha];
    switch (type) {
      case 'lowpass':
        b = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2];
        break;
      case 'highpass':
        b = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2];
        break;
      case 'bandpass':
        b = [alpha, 0, -alpha];
        break;
      case 'peak':
        b = [1 + alpha * A, -2 * cos, 1 - alpha * A];
        a = [1 + alpha / A, -2 * cos, 1 - alpha / A];
        break;
      case 'lowshelf':
        b = [A * (A + 1 - (A - 1) * cos + s), 2 * A * (A - 1 - (A + 1) * cos), A * (A + 1 - (A - 1) * cos - s)];
        a = [A + 1 + (A - 1) * cos + s, -2 * (A - 1 + (A + 1) * cos), A + 1 + (A - 1) * cos - s];
        break;
      case 'highshelf':
        b = [A * (A + 1 + (A - 1) * cos + s), -2 * A * (A - 1 + (A + 1) * cos), A * (A + 1 + (A - 1) * cos - s)];
        a = [A + 1 - (A - 1) * cos + s, 2 * (A - 1 - (A + 1) * cos), A + 1 - (A - 1) * cos - s];
        break;
    }
    this.b0 = b[0] / a[0];
    this.b1 = b[1] / a[0];
    this.b2 = b[2] / a[0];
    this.a1 = a[1] / a[0];
    this.a2 = a[2] / a[0];
  }

  next(x: number): number {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    return y;
  }

  process(data: Float32Array): void {
    for (let i = 0; i < data.length; i++) data[i] = this.next(data[i]);
  }
}

/** Línea de retardo con lectura en posiciones fraccionarias (eco, coro, vibrato). */
export class DelayLine {
  private readonly buf: Float32Array;
  private w = 0;

  constructor(maxSamples: number) {
    this.buf = new Float32Array(Math.ceil(maxSamples) + 2);
  }

  write(x: number): void {
    this.buf[this.w] = x;
    if (++this.w === this.buf.length) this.w = 0;
  }

  /** Lo que se escribió hace `delay` muestras (1 = lo último). */
  read(delay: number): number {
    const n = this.buf.length;
    let p = this.w - delay;
    if (p < 0) p += n;
    const i = Math.floor(p);
    const a = this.buf[i % n];
    return a + (this.buf[(i + 1) % n] - a) * (p - i);
  }
}

/** Reverberación (Schroeder/Freeverb): 8 peines con amortiguación y 4 pasa-todo, un canal. */
export class Reverb {
  private readonly combs: { buf: Float32Array; i: number; low: number }[];
  private readonly passes: { buf: Float32Array; i: number }[];

  constructor(
    rate: number,
    private readonly feedback: number,
    private readonly damp: number,
    spread: number,
  ) {
    const size = (n: number) => new Float32Array(Math.max(1, Math.round(((n + spread) * rate) / 44100)));
    this.combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((n) => ({ buf: size(n), i: 0, low: 0 }));
    this.passes = [556, 441, 341, 225].map((n) => ({ buf: size(n), i: 0 }));
  }

  next(x: number): number {
    let out = 0;
    const input = x * 0.03;
    for (const c of this.combs) {
      const y = c.buf[c.i];
      c.low = y * (1 - this.damp) + c.low * this.damp;
      c.buf[c.i] = input + c.low * this.feedback;
      if (++c.i === c.buf.length) c.i = 0;
      out += y;
    }
    for (const p of this.passes) {
      const y = p.buf[p.i];
      p.buf[p.i] = out + y * 0.5;
      if (++p.i === p.buf.length) p.i = 0;
      out = y - out;
    }
    return out;
  }
}

/** Por encima de este nivel el sonido se comprime suave en vez de cortarse (evita el chasquido). */
const KNEE = 0.85;

export function softLimit(data: Float32Array): void {
  for (let i = 0; i < data.length; i++) {
    const a = Math.abs(data[i]);
    if (a > KNEE) data[i] = Math.sign(data[i]) * (KNEE + (1 - KNEE) * Math.tanh((a - KNEE) / (1 - KNEE)));
  }
}
