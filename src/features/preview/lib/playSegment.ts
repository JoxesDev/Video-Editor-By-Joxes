// SPDX-License-Identifier: GPL-3.0-or-later
import { usePlaybackStore } from '../store';

let stopCurrent: (() => void) | null = null;

/** ¿Se está reproduciendo un tramo de muestra (y no el video, con el botón ▶)? */
export const isPlayingSegment = (): boolean => stopCurrent !== null;

/**
 * Reproduce un tramo de la línea de tiempo (para ver una animación o transición recién elegida)
 * y, al llegar a `until`, pausa y deja el cursor en `rest`.
 *
 * Saltar y reproducir van seguidos, sin esperar: en iPhone el audio (y con él la reproducción)
 * solo puede arrancar dentro del mismo toque. El final se detecta con el tiempo del reproductor,
 * no con un temporizador, porque en el celular decodificar el primer cuadro puede tardar.
 */
export function playSegment(from: number, until: number, rest: number): void {
  const { player } = usePlaybackStore.getState();
  if (!player) return;
  stopCurrent?.();
  let started = false;
  const off = player.onChange(({ currentTime, playing }) => {
    if (playing) started = true;
    if (playing && currentTime >= until - 0.01) {
      finish();
      player.pause();
      void player.seek(Math.max(0, rest));
    } else if (started && !playing) {
      finish(); // se pausó a mano o terminó el video
    }
  });
  const safety = window.setTimeout(() => finish(), 15000);
  const finish = () => {
    off();
    window.clearTimeout(safety);
    if (stopCurrent === finish) stopCurrent = null;
  };
  stopCurrent = finish;

  if (usePlaybackStore.getState().playing) player.pause();
  void player.seek(Math.max(0, from));
  void player.play();
}
