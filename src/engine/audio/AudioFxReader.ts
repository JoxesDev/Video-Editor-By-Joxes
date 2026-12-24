// SPDX-License-Identifier: GPL-3.0-or-later
import type { AudioBufferSink } from 'mediabunny';
import { softLimit, type Biquad } from './dsp';
import { eqFilters, isFlatEq, type EqGains } from './equalizer';
import { Resampler, SampleQueue, TimeStretch } from './stretch';
import { voiceDef, type VoiceEffect, type VoiceProcessor } from './voices';

/** Ajustes de un clip de la pista de audio, además del volumen. */
export interface AudioFx {
  /** Al cambiar la velocidad, mantener el tono (por defecto, sí). */
  keepPitch?: boolean;
  /** Tono en semitonos (12 = una octava). */
  pitch?: number;
  eq?: EqGains;
  voice?: VoiceEffect;
}

export const MAX_PITCH = 12;

/** ¿Hay algo que procesar? Si no, el sonido va directo, como siempre. */
export const hasAudioFx = (speed: number, fx: AudioFx): boolean =>
  speed !== 1 || !!fx.pitch || !!fx.voice || !isFlatEq(fx.eq);

interface FxSource {
  start: number; // en la línea de tiempo
  in: number;
  out: number;
  speed: number;
  fx?: AudioFx;
}

/** Un poco de sonido después del corte: la última unión lo necesita para calzar. */
const TAIL = 0.1;
/** Saltos menores a esto entre un trozo decodificado y el siguiente son redondeo. */
const GAP = 0.005;

/**
 * Lee un clip de audio ya procesado, de corrido y a la frecuencia pedida:
 * archivo → velocidad → tono → ecualizador → efecto de voz.
 *
 * Todo el estado vive aquí, así que leerlo en trozos (de la vista previa o de la exportación) da
 * lo mismo que leerlo entero: no hay cortes en las uniones.
 */
export class AudioFxReader {
  /** Muestras entregadas desde `from`. */
  position = 0;
  private readonly it: AsyncGenerator<{ buffer: AudioBuffer; timestamp: number }, void, unknown>;
  private readonly srcFrom: number;
  private readonly input = new SampleQueue();
  private stretched: SampleQueue | null = null;
  private stretch: TimeStretch | null = null;
  private resampler: Resampler | null = null;
  private eq: Biquad[][] = [];
  private voice: VoiceProcessor | null = null;
  private inRate = 0;
  private ended = false;

  constructor(
    sink: AudioBufferSink,
    private readonly item: FxSource,
    /** Desde qué momento de la línea de tiempo. */
    from: number,
    private readonly outRate: number,
  ) {
    this.srcFrom = item.in + (from - item.start) * item.speed;
    this.it = sink.buffers(this.srcFrom, item.out + TAIL * Math.max(1, item.speed));
  }

  /** Decodifica el siguiente trozo a la cola. */
  private async pull(): Promise<void> {
    const r = await this.it.next();
    if (r.done) {
      this.ended = true;
      return;
    }
    const { buffer, timestamp } = r.value;
    if (!this.inRate) this.setup(buffer.sampleRate, Math.min(2, buffer.numberOfChannels));
    const rate = this.inRate;
    let channels = Array.from({ length: Math.min(2, buffer.numberOfChannels) }, (_, c) => buffer.getChannelData(c));
    let offset = Math.round((timestamp - this.srcFrom) * rate) - this.input.end;
    if (this.input.end > 0 && Math.abs(offset) < GAP * rate) offset = 0;
    if (offset < 0) channels = channels.map((d) => d.subarray(Math.min(d.length, -offset)));
    // El sonido empieza después (o tiene un hueco): silencio hasta ahí.
    else if (offset > 0) this.input.push(channels.map(() => new Float32Array(offset)));
    if (channels[0].length) this.input.push(channels);
  }

  private setup(inRate: number, channels: number): void {
    const { speed, fx = {} } = this.item;
    this.inRate = inRate;
    const voice = voiceDef(fx.voice?.id);
    const amount = fx.voice?.amount ?? 0;
    const semitones = (fx.pitch ?? 0) + (voice?.semitones?.(amount) ?? 0);
    // Leer más rápido sube el tono; estirar corrige la duración para que quede la velocidad pedida.
    const pitch = 2 ** (semitones / 12) * (fx.keepPitch === false ? speed : 1);
    const tempo = speed / pitch;
    if (Math.abs(tempo - 1) > 1e-6) {
      this.stretch = new TimeStretch(inRate, tempo);
      this.stretched = new SampleQueue();
    }
    this.resampler = new Resampler((pitch * inRate) / this.outRate);
    if (fx.eq && !isFlatEq(fx.eq)) this.eq = Array.from({ length: channels }, () => eqFilters(fx.eq!, this.outRate));
    this.voice = voice?.create?.(this.outRate, channels, amount) ?? null;
  }

  /** Los siguientes `frames` ya procesados (uno o dos canales); null si el archivo no trae sonido. */
  async read(frames: number): Promise<Float32Array[] | null> {
    while (!this.resampler && !this.ended) await this.pull();
    const { resampler, stretch, stretched, input } = this;
    if (!resampler) return null;
    const needed = resampler.needs(frames);
    if (stretch && stretched) {
      while (stretched.end < needed) {
        while (input.end < stretch.needs && !this.ended) await this.pull();
        stretch.next(input, stretched);
      }
    } else {
      while (input.end < needed && !this.ended) await this.pull();
    }
    const out = resampler.read(stretched ?? input, frames);
    this.eq.forEach((filters, c) => filters.forEach((f) => f.process(out[c])));
    this.voice?.(out);
    if (this.eq.length || this.voice) out.forEach(softLimit);
    this.position += frames;
    return out;
  }

  close(): void {
    this.ended = true;
    void this.it.return().catch(() => {});
  }
}
