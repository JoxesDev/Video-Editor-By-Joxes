// SPDX-License-Identifier: GPL-3.0-or-later
import { SourcePool } from '@/engine';
import { useProjectStore } from './store';

/** Archivos abiertos del proyecto (uno por medio importado), compartidos por todas las features. */
export const sourcePool = new SourcePool();

const waveformsRequested = new Set<string>();

/**
 * Calcula la forma de onda de un medio la primera vez que se necesita mostrarla.
 * Decodifica todo el audio del archivo, así que no se hace al importar (en el celular no se usa).
 */
export function ensureWaveform(mediaId: string): void {
  if (waveformsRequested.has(mediaId)) return;
  const source = sourcePool.get(mediaId);
  if (!source?.info.hasAudio) return;
  waveformsRequested.add(mediaId);
  void source.waveform().then((waveform) => {
    if (waveform) useProjectStore.getState().updateMedia(mediaId, { waveform });
  });
}
