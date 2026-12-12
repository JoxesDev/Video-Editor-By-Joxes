// SPDX-License-Identifier: GPL-3.0-or-later
import { create } from 'zustand';

export type ClipToolView = 'main' | 'volume' | 'speed' | 'filter' | 'transition';

interface ToolViewState {
  view: ClipToolView;
  /** Clip para el que se abrió la vista (al seleccionar otro clip se vuelve al menú). */
  clipId: string | null;
  open: (view: ClipToolView, clipId: string | null) => void;
}

export const useToolView = create<ToolViewState>((set) => ({
  view: 'main',
  clipId: null,
  open: (view, clipId) => set({ view, clipId }),
}));
