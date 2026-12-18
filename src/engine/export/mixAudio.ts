// SPDX-License-Identifier: GPL-3.0-or-later
import { audioItems, itemEnd, scheduleGain, type AudioResolver, type Composition } from '../playback/TimelinePlayer';

export const SAMPLE_RATE = 48000;
export const CHANNELS = 2;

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
): Promise<AudioBuffer> {
  const length = Math.max(1, Math.round((to - from) * sampleRate));
  const ctx = new OfflineAudioContext(channels, length, sampleRate);

  for (const it of audioItems(comp)) {
    if (itemEnd(it) <= from || it.start >= to) continue;
    const sink = resolve(it.sourceId)?.audio;
    if (!sink) continue;

    // Parte del archivo que cae dentro del bloque
    const srcFrom = it.in + (Math.max(it.start, from) - it.start) * it.speed;
    const srcTo = Math.min(it.out, it.in + (to - it.start) * it.speed);
    const gain = ctx.createGain();
    // Volumen con subidas/bajadas (transiciones y fundidos de la música)
    scheduleGain(gain.gain, it.gain, from, (t) => t - from);
    gain.connect(ctx.destination);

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
  return ctx.startRendering();
}
