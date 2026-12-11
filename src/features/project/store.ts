// SPDX-License-Identifier: GPL-3.0-or-later
import { create } from 'zustand';
import type { VideoInfo } from '@/engine';
import { createId } from '@/shared/lib/time';

export interface MediaItem {
  id: string;
  name: string;
  file: File;
  status: 'loading' | 'ready' | 'unsupported';
  info?: VideoInfo;
  error?: string;
}

/**
 * Modelo central del proyecto. Por ahora solo guarda los medios importados y cuál está activo;
 * en el paso 2 se agregan pistas y clips de la línea de tiempo (y el historial deshacer/rehacer).
 */
interface ProjectState {
  media: MediaItem[];
  activeMediaId: string | null;
  addMedia: (file: File) => string;
  updateMedia: (id: string, patch: Partial<MediaItem>) => void;
  setActiveMedia: (id: string | null) => void;
}

export const useProjectStore = create<ProjectState>((set) => ({
  media: [],
  activeMediaId: null,
  addMedia: (file) => {
    const id = createId();
    set((s) => ({ media: [...s.media, { id, name: file.name, file, status: 'loading' }] }));
    return id;
  },
  updateMedia: (id, patch) =>
    set((s) => ({ media: s.media.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),
  setActiveMedia: (id) => set({ activeMediaId: id }),
}));

export const selectActiveMedia = (s: ProjectState) =>
  s.media.find((m) => m.id === s.activeMediaId) ?? null;
