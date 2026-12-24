// SPDX-License-Identifier: GPL-3.0-or-later
// Efectos de voz. Cada uno puede cambiar el tono (semitonos) y además procesar el sonido.
import { Biquad, DelayLine, Reverb } from './dsp';

/** Procesa un trozo en el lugar. `ch` trae uno o dos canales del mismo largo. */
export type VoiceProcessor = (ch: Float32Array[]) => void;

interface VoiceDef {
  id: string;
  label: string;
  /** Intensidad con la que se agrega (0 a 1). */
  amount: number;
  /** Cambio de tono según la intensidad. */
  semitones?: (amount: number) => number;
  create?: (rate: number, channels: number, amount: number) => VoiceProcessor;
}

const TAU = Math.PI * 2;

/** Efecto que trabaja muestra por muestra en cada canal, mezclado con el sonido original. */
function perChannel(make: (rate: number, channel: number, amount: number) => (x: number) => number, wet: (amount: number) => number) {
  return (rate: number, channels: number, amount: number): VoiceProcessor => {
    const w = wet(amount);
    const run = Array.from({ length: channels }, (_, c) => make(rate, c, amount));
    return (ch) => {
      for (let c = 0; c < ch.length; c++) {
        const d = ch[c];
        const f = run[c];
        for (let i = 0; i < d.length; i++) d[i] += (f(d[i]) - d[i]) * w;
      }
    };
  };
}

/** Eco y reverberación: se suman al original en vez de reemplazarlo. */
const added = (make: (rate: number, channel: number, amount: number) => (x: number) => number) =>
  perChannel((rate, c, amount) => {
    const f = make(rate, c, amount);
    return (x) => x + f(x);
  }, () => 1);

const reverb = (feedback: number, damp: number, level: number) =>
  added((rate, c, amount) => {
    const r = new Reverb(rate, feedback, damp, c * 23);
    return (x) => r.next(x) * level * amount;
  });

/** Retardo que sube y baja: mueve el tono (vibrato) o, mezclado, engorda la voz (coro). */
function wobble(rate: number, hz: number, depthMs: number, phase = 0) {
  const depth = (depthMs * rate) / 1000;
  const line = new DelayLine(depth * 2 + 4);
  let p = phase;
  return (x: number) => {
    line.write(x);
    p += (TAU * hz) / rate;
    if (p > TAU) p -= TAU;
    return line.read(2 + depth * (1 + Math.sin(p)));
  };
}

/** Banda angosta de un parlante chico, con saturación. */
function smallSpeaker(rate: number, low: number, high: number, drive: number) {
  const f = [
    new Biquad('highpass', rate, low),
    new Biquad('highpass', rate, low),
    new Biquad('lowpass', rate, high),
    new Biquad('lowpass', rate, high),
  ];
  // Más saturación suena más fuerte: se compensa.
  const level = 0.8 * Math.sqrt(3 / Math.max(3, drive));
  return (x: number) => {
    const y = f[1].next(f[0].next(x));
    return f[3].next(f[2].next(Math.tanh(y * drive) * level));
  };
}

/** Ruido repetible: exportar dos veces da el mismo resultado. */
function noise(seed: number) {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return s / 2147483648;
  };
}

const ROBOT_BANDS = 18;

/** Robot (vocoder): la voz mueve el volumen de cada banda de un sonido sintético y constante. */
function robot(rate: number, channels: number, amount: number): VoiceProcessor {
  const top = Math.min(7500, rate * 0.42);
  const release = Math.exp(-1 / (rate * 0.012));
  const attack = Math.exp(-1 / (rate * 0.002));
  const bands = Array.from({ length: ROBOT_BANDS }, (_, i) => {
    const freq = 120 * (top / 120) ** (i / (ROBOT_BANDS - 1));
    return {
      voice: [new Biquad('bandpass', rate, freq, 5), new Biquad('bandpass', rate, freq, 5)],
      carrier: [new Biquad('bandpass', rate, freq, 5), new Biquad('bandpass', rate, freq, 5)],
      env: 0,
    };
  });
  const hiss = noise(7);
  const pitch = 95;
  let p1 = 0;
  let p2 = 0;
  return (ch) => {
    const n = ch[0].length;
    for (let i = 0; i < n; i++) {
      const x = channels > 1 ? (ch[0][i] + ch[1][i]) / 2 : ch[0][i];
      p1 = (p1 + pitch / rate) % 1;
      p2 = (p2 + (pitch * 1.006) / rate) % 1;
      const saw = p1 + p2 - 1 + hiss() * 0.25; // el ruido da las «s»
      let y = 0;
      for (const b of bands) {
        const level = Math.abs(b.voice[1].next(b.voice[0].next(x)));
        const k = level > b.env ? attack : release;
        b.env = level + (b.env - level) * k;
        y += b.carrier[1].next(b.carrier[0].next(saw)) * b.env;
      }
      y *= 22;
      for (let c = 0; c < ch.length; c++) ch[c][i] += (y - ch[c][i]) * amount;
    }
  };
}

export const VOICES = [
  { id: 'chipmunk', label: 'Ardilla', amount: 0.5, semitones: (a) => 4 + 8 * a },
  { id: 'high', label: 'Aguda', amount: 0.5, semitones: (a) => 1 + 5 * a },
  { id: 'deep', label: 'Grave', amount: 0.5, semitones: (a) => -1 - 5 * a },
  {
    id: 'monster',
    label: 'Monstruo',
    amount: 0.5,
    semitones: (a) => -5 - 6 * a,
    create: perChannel((rate, c) => {
      const growl = wobble(rate, 31, 0.5, c);
      const low = new Biquad('lowshelf', rate, 180, Math.SQRT1_2, 5);
      return (x) => Math.tanh(low.next(growl(x)) * 1.6);
    }, (a) => 0.4 + 0.6 * a),
  },
  { id: 'robot', label: 'Robot', amount: 1, create: robot },
  {
    id: 'alien',
    label: 'Alienígena',
    amount: 0.7,
    semitones: (a) => 3 * a,
    create: perChannel((rate) => {
      const wave = wobble(rate, 6, 1.2);
      let p = 0;
      return (x) => {
        p = (p + 140 / rate) % 1;
        return wave(x) * Math.sin(p * TAU) * 1.4;
      };
    }, (a) => a),
  },
  { id: 'tremble', label: 'Temblorosa', amount: 0.5, create: perChannel((rate, _c, a) => wobble(rate, 7, 0.3 + 1.4 * a), () => 1) },
  {
    id: 'chorus',
    label: 'Coro',
    amount: 0.6,
    create: added((rate, c, a) => {
      const voices = [wobble(rate, 0.7, 7, c), wobble(rate, 1.1, 10, 2 + c), wobble(rate, 0.5, 13, 4 + c)];
      return (x) => voices.reduce((sum, v) => sum + v(x), 0) * 0.45 * a;
    }),
  },
  {
    id: 'echo',
    label: 'Eco',
    amount: 0.5,
    create: added((rate, _c, a) => {
      const time = Math.round(0.3 * rate);
      const line = new DelayLine(time + 2);
      return (x) => {
        const y = line.read(time);
        line.write(x + y * (0.2 + 0.4 * a));
        return y * (0.25 + 0.6 * a);
      };
    }),
  },
  { id: 'room', label: 'Sala', amount: 0.5, create: reverb(0.74, 0.4, 1.6) },
  { id: 'cathedral', label: 'Catedral', amount: 0.5, create: reverb(0.93, 0.2, 1.5) },
  { id: 'phone', label: 'Teléfono', amount: 1, create: perChannel((rate) => smallSpeaker(rate, 400, 3000, 2), (a) => a) },
  { id: 'megaphone', label: 'Megáfono', amount: 1, create: perChannel((rate, _c, a) => smallSpeaker(rate, 600, 4200, 3 + 9 * a), (a) => a) },
  {
    id: 'radio',
    label: 'Radio antigua',
    amount: 0.8,
    create: perChannel((rate) => {
      const speaker = smallSpeaker(rate, 300, 2600, 3);
      const hiss = noise(3);
      return (x) => {
        const n = hiss();
        return speaker(x + n * 0.008 + (Math.abs(n) > 0.99985 ? n * 0.5 : 0));
      };
    }, (a) => a),
  },
  {
    id: 'underwater',
    label: 'Bajo el agua',
    amount: 0.8,
    create: perChannel((rate) => {
      const f = [new Biquad('lowpass', rate, 480), new Biquad('lowpass', rate, 480, 1.2)];
      const wave = wobble(rate, 1.6, 4);
      return (x) => wave(f[1].next(f[0].next(x))) * 1.5;
    }, (a) => a),
  },
  {
    id: '8bit',
    label: '8 bits',
    amount: 0.6,
    create: perChannel((rate, _c, a) => {
      const hold = rate / (11000 - 7000 * a);
      const steps = 2 ** (6 - 3 * a);
      let count = hold;
      let last = 0;
      return (x) => {
        if (++count >= hold) {
          count -= hold;
          last = Math.round(x * steps) / steps;
        }
        return last;
      };
    }, () => 1),
  },
] as const satisfies readonly VoiceDef[];

export type VoiceId = (typeof VOICES)[number]['id'];

/** Efecto de voz elegido, con su intensidad (0 a 1). */
export interface VoiceEffect {
  id: VoiceId;
  amount: number;
}

export const voiceDef = (id: VoiceId | undefined): VoiceDef | undefined => VOICES.find((v) => v.id === id);
