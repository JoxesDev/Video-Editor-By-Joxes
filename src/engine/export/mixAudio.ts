// SPDX-License-Identifier: GPL-3.0-or-later
import { AudioFxReader } from '../audio/AudioFxReader';
import { audioItems, itemEnd, scheduleGain, type AudioResolver, type Composition } from '../playback/TimelinePlayer';

export const SAMPLE_RATE = 48000;
export const CHANNELS = 2;

/** Lectores del audio con efectos: siguen de un bloque al siguiente (sin cortes en las uniones). */
export type FxReaders = Map<string, AudioFxReader>;

export function closeReaders(readers: FxReaders): void {
  for (const r of readers.values()) r.close();
  readers.clear();
}

/**
 * Mezcla el audio de todos los clips en el intervalo [from, to) de la línea de tiempo,
 * respetando recortes y volumen. Usa un OfflineAudioContext (renderiza más rápido que tiempo real).
 */
export async function mixAudio(
  comp: Composition,
  resolve: AudioResolver,
  from: number,
  to: number,
  sampleRate = SAMPLE_RATE,
  channels = CHANNELS,
  readers?: FxReaders,
): Promise<AudioBuffer> {
  const length = Math.max(1, Math.round((to - from) * sampleRate));
  const ctx = new OfflineAudioContext(channels, length, sampleRate);

  const fxReaders: FxReaders = readers ?? new Map();

  for (const it of audioItems(comp)) {
    if (itemEnd(it) <= from || it.start >= to) {
      // Ya terminó: se suelta su lector.
      const done = it.audioId && itemEnd(it) <= from ? fxReaders.get(it.audioId) : undefined;
      if (done) {
        done.close();
        fxReaders.delete(it.audioId!);
      }
      continue;
    }
    const sink = resolve(it.sourceId)?.audio;
    if (!sink) continue;

    // Parte del archivo que cae dentro del bloque
    const srcFrom = it.in + (Math.max(it.start, from) - it.start) * it.speed;
    const srcTo = Math.min(it.out, it.in + (to - it.start) * it.speed);
    const gain = ctx.createGain();
    // Volumen con subidas/bajadas (transiciones y fundidos de la música)
    scheduleGain(gain.gain, it.gain, from, (t) => t - from);
    gain.connect(ctx.destination);

    if (it.fx && it.audioId) {
      const first = Math.round(it.start * sampleRate);
      const block = Math.round(from * sampleRate);
      const a = Math.max(first, block);
      const frames = Math.min(Math.round(itemEnd(it) * sampleRate), block + length) - a;
      if (frames <= 0) continue;
      let reader = fxReaders.get(it.audioId);
      if (!reader) {
        reader = new AudioFxReader(sink, it, a === first ? it.start : a / sampleRate, sampleRate);
        fxReaders.set(it.audioId, reader);
      }
      const data = await reader.read(frames);
      if (!data) continue;
      const buffer = ctx.createBuffer(data.length, frames, sampleRate);
      data.forEach((d, c) => buffer.getChannelData(c).set(d));
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.connect(gain);
      node.start((a - block) / sampleRate);
      continue;
    }

    for await (const { buffer, timestamp } of sink.buffers(srcFrom, srcTo)) {
      const offset = Math.max(0, srcFrom - timestamp);
      const end = Math.min(timestamp + buffer.duration, srcTo);
      const duration = end - (timestamp + offset);
      if (duration <= 0) continue;
      const when = it.start + (timestamp + offset - it.in) / it.speed - from;
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.playbackRate.value = it.speed;
      node.connect(gain);
      node.start(Math.max(0, when), offset, duration);
    }
  }
  if (!readers) closeReaders(fxReaders);
  return ctx.startRendering();
}
