// SPDX-License-Identifier: GPL-3.0-or-later
import { create } from 'zustand';
import type { TimelinePlayer } from '@/engine';

/** Estado de reproducción compartido: lo usan el reproductor y la línea de tiempo (cursor). */
interface PlaybackState {
  player: TimelinePlayer | null;
  currentTime: number;
  duration: number;
  playing: boolean;
}

export const usePlaybackStore = create<PlaybackState>(() => ({
  player: null,
  currentTime: 0,
  duration: 0,
  playing: false,
}));
