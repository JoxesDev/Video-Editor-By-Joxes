// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect } from 'react';
import { useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';

/**
 * Atajos de teclado: Ctrl+Z / Ctrl+Shift+Z (o Ctrl+Y), Ctrl+B dividir, Ctrl+D duplicar,
 * Supr eliminar, Esc deseleccionar, ←/→ un cuadro (con Shift, 1 s), Inicio/Fin.
 */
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
      } else if (mod && key === 'd') {
        e.preventDefault();
        if (project.selectedAudioId) project.duplicateAudio(project.selectedAudioId);
        else if (project.selectedOverlayId) project.duplicateOverlay(project.selectedOverlayId);
        else if (project.selectedClipId) project.duplicateClip(project.selectedClipId);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const { player, currentTime } = usePlaybackStore.getState();
        const step = (e.shiftKey ? 1 : 1 / 30) * (e.key === 'ArrowLeft' ? -1 : 1);
        void player?.seek(currentTime + step);
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        const { player, duration } = usePlaybackStore.getState();
        void player?.seek(e.key === 'Home' ? 0 : duration);
      } else if (mod && key === 'b') {
        e.preventDefault();
        const t = usePlaybackStore.getState().currentTime;
        if (project.selectedAudioId) project.splitAudioAt(project.selectedAudioId, t);
        else project.splitAt(t);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && project.selectedAudioId) {
        e.preventDefault();
        project.deleteAudio(project.selectedAudioId);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && project.selectedOverlayId) {
        e.preventDefault();
        project.deleteOverlay(project.selectedOverlayId);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && project.selectedClipId) {
        e.preventDefault();
        project.deleteClip(project.selectedClipId);
      } else if (e.key === 'Escape') {
        project.selectClip(null);
        project.selectOverlay(null);
        project.selectAudio(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
