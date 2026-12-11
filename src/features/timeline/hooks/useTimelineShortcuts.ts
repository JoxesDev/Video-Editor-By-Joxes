// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect } from 'react';
import { useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';

/** Atajos de teclado: Ctrl+Z / Ctrl+Shift+Z (o Ctrl+Y), Ctrl+B dividir, Supr eliminar, Esc deseleccionar. */
export function useTimelineShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const project = useProjectStore.getState();
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      if (mod && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) project.redo();
        else project.undo();
      } else if (mod && key === 'y') {
        e.preventDefault();
        project.redo();
      } else if (mod && key === 'b') {
        e.preventDefault();
        project.splitAt(usePlaybackStore.getState().currentTime);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && project.selectedClipId) {
        e.preventDefault();
        project.deleteClip(project.selectedClipId);
      } else if (e.key === 'Escape') {
        project.selectClip(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
