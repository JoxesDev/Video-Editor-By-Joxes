// SPDX-License-Identifier: GPL-3.0-or-later
import { create } from 'zustand';
import type { VideoInfo } from '@/engine';
import { createId } from '@/shared/lib/time';
import {
  MAX_VOLUME,
  findSplitTarget,
  layoutClips,
  moveClip,
  splitClip,
  trimClip,
  type Clip,
} from './timeline';

export interface MediaItem {
  id: string;
  name: string;
  file: File;
  status: 'loading' | 'ready' | 'unsupported';
  info?: VideoInfo;
  thumbnail?: string;
  /** Picos de audio (WAVEFORM_RATE por segundo); se calcula después de importar. */
  waveform?: Float32Array;
  error?: string;
}

const HISTORY_LIMIT = 100;

/**
 * Modelo central del proyecto: medios importados, clips de la pista principal e historial.
 * Cada cambio en los clips guarda el estado anterior para deshacer/rehacer.
 */
interface ProjectState {
  media: MediaItem[];
  clips: Clip[];
  selectedClipId: string | null;
  past: Clip[][];
  future: Clip[][];

  addMedia: (file: File) => string;
  updateMedia: (id: string, patch: Partial<MediaItem>) => void;

  addClip: (mediaId: string) => void;
  selectClip: (id: string | null) => void;
  splitAt: (time: number) => void;
  deleteClip: (id: string) => void;
  duplicateClip: (id: string) => void;
  moveClip: (id: string, toIndex: number) => void;

  /** Guarda un punto de deshacer antes de una edición continua (por ejemplo, arrastrar para recortar). */
  beginEdit: () => void;
  /** Recorte en vivo mientras se arrastra (no agrega historial por cada movimiento). */
  trimClipLive: (id: string, range: { in: number; out: number }) => void;
  /** Cambia el volumen en vivo (llamar a beginEdit al empezar a mover el control). */
  setClipVolumeLive: (id: string, volume: number) => void;

  undo: () => void;
  redo: () => void;
}

export const useProjectStore = create<ProjectState>((set, get) => {
  /** Aplica un cambio de clips guardando el estado anterior en el historial. */
  const commit = (clips: Clip[], patch: Partial<ProjectState> = {}) =>
    set((s) => ({
      ...patch,
      clips,
      past: [...s.past, s.clips].slice(-HISTORY_LIMIT),
      future: [],
    }));

  const keepSelection = (clips: Clip[], id: string | null) =>
    id && clips.some((c) => c.id === id) ? id : null;

  return {
    media: [],
    clips: [],
    selectedClipId: null,
    past: [],
    future: [],

    addMedia: (file) => {
      const id = createId();
      set((s) => ({ media: [...s.media, { id, name: file.name, file, status: 'loading' }] }));
      return id;
    },
    updateMedia: (id, patch) =>
      set((s) => ({ media: s.media.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),

    addClip: (mediaId) => {
      const media = get().media.find((m) => m.id === mediaId);
      if (!media?.info) return;
      const clip: Clip = { id: createId(), mediaId, in: 0, out: media.info.duration, volume: 1 };
      commit([...get().clips, clip]);
    },

    selectClip: (id) => set({ selectedClipId: id }),

    splitAt: (time) => {
      const { clips, selectedClipId } = get();
      const target = findSplitTarget(layoutClips(clips), selectedClipId, time);
      if (!target) return;
      const result = splitClip(clips, target.id, time, createId());
      if (result) commit(result.clips, { selectedClipId: result.rightId });
    },

    deleteClip: (id) => {
      const clips = get().clips.filter((c) => c.id !== id);
      commit(clips, { selectedClipId: null });
    },

    duplicateClip: (id) => {
      const { clips } = get();
      const index = clips.findIndex((c) => c.id === id);
      if (index < 0) return;
      const copy: Clip = { ...clips[index], id: createId() };
      const next = [...clips];
      next.splice(index + 1, 0, copy);
      commit(next, { selectedClipId: copy.id });
    },

    moveClip: (id, toIndex) => {
      const { clips } = get();
      const next = moveClip(clips, id, toIndex);
      if (next.some((c, i) => c !== clips[i])) commit(next);
    },

    beginEdit: () =>
      set((s) => ({ past: [...s.past, s.clips].slice(-HISTORY_LIMIT), future: [] })),

    trimClipLive: (id, range) => {
      const { clips, media } = get();
      const clip = clips.find((c) => c.id === id);
      const duration = media.find((m) => m.id === clip?.mediaId)?.info?.duration;
      if (!clip || duration === undefined) return;
      set({ clips: trimClip(clips, id, range, duration) });
    },

    setClipVolumeLive: (id, volume) =>
      set((s) => ({
        clips: s.clips.map((c) =>
          c.id === id ? { ...c, volume: Math.max(0, Math.min(MAX_VOLUME, volume)) } : c,
        ),
      })),

    undo: () =>
      set((s) => {
        const previous = s.past.at(-1);
        if (!previous) return s;
        return {
          clips: previous,
          past: s.past.slice(0, -1),
          future: [s.clips, ...s.future],
          selectedClipId: keepSelection(previous, s.selectedClipId),
        };
      }),

    redo: () =>
      set((s) => {
        const [next, ...rest] = s.future;
        if (!next) return s;
        return {
          clips: next,
          past: [...s.past, s.clips],
          future: rest,
          selectedClipId: keepSelection(next, s.selectedClipId),
        };
      }),
  };
});
