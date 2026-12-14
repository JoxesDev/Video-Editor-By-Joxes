// SPDX-License-Identifier: GPL-3.0-or-later
import { Copy, ImagePlus, Redo2, Scissors, Sparkles, Trash2, Type, Undo2, ZoomIn, ZoomOut } from 'lucide-react';
import { IconButton } from '@/shared/ui';
import { findSplitTarget, layoutClips, useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';

interface TimelineToolbarProps {
  pxPerSecond: number;
  zoomRange: { min: number; max: number };
  onZoom: (pps: number) => void;
  onAddText?: () => void;
  onAddImage?: () => void;
  onAddEffect?: () => void;
}

/** Barra de herramientas de la línea de tiempo (escritorio). */
export function TimelineToolbar({ pxPerSecond, zoomRange, onZoom, onAddText, onAddImage, onAddEffect }: TimelineToolbarProps) {
  const clips = useProjectStore((s) => s.clips);
  const selectedId = useProjectStore((s) => s.selectedClipId);
  const selectedOverlayId = useProjectStore((s) => s.selectedOverlayId);
  const canUndo = useProjectStore((s) => s.past.length > 0);
  const canRedo = useProjectStore((s) => s.future.length > 0);
  const { splitAt, deleteClip, duplicateClip, deleteOverlay, duplicateOverlay, undo, redo } = useProjectStore.getState();
  const hasSelection = !!selectedId || !!selectedOverlayId;
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const canSplit = !!findSplitTarget(layoutClips(clips), selectedId, currentTime);

  // El zoom se muestra en escala logarítmica para que el control sea parejo.
  const toSlider = (pps: number) => Math.log(pps / zoomRange.min) / Math.log(zoomRange.max / zoomRange.min);
  const fromSlider = (v: number) => zoomRange.min * Math.pow(zoomRange.max / zoomRange.min, v);

  return (
    <div className="tl-toolbar" role="toolbar" aria-label="Herramientas de edición">
      <IconButton label="Dividir (Ctrl+B)" icon={<Scissors size={18} />} disabled={!canSplit} onClick={() => splitAt(currentTime)} />
      <IconButton
        label="Duplicar (Ctrl+D)"
        icon={<Copy size={18} />}
        disabled={!hasSelection}
        onClick={() => (selectedOverlayId ? duplicateOverlay(selectedOverlayId) : selectedId && duplicateClip(selectedId))}
      />
      <IconButton
        label="Eliminar (Supr)"
        icon={<Trash2 size={18} />}
        disabled={!hasSelection}
        onClick={() => (selectedOverlayId ? deleteOverlay(selectedOverlayId) : selectedId && deleteClip(selectedId))}
      />
      <span className="tl-toolbar__sep" />
      <IconButton label="Agregar texto (T)" icon={<Type size={18} />} onClick={onAddText} />
      <IconButton label="Agregar imagen" icon={<ImagePlus size={18} />} onClick={onAddImage} />
      {onAddEffect && <IconButton label="Efectos" icon={<Sparkles size={18} />} onClick={onAddEffect} />}
      <span className="tl-toolbar__sep" />
      <IconButton label="Deshacer (Ctrl+Z)" icon={<Undo2 size={18} />} disabled={!canUndo} onClick={undo} />
      <IconButton label="Rehacer (Ctrl+Shift+Z)" icon={<Redo2 size={18} />} disabled={!canRedo} onClick={redo} />
      <span className="tl-toolbar__spacer" />
      <span className="tl-toolbar__hint">Ctrl + rueda para zoom · arrastra un clip para moverlo</span>
      <IconButton label="Alejar" icon={<ZoomOut size={18} />} onClick={() => onZoom(pxPerSecond / 1.5)} />
      <input
        className="tl-toolbar__zoom"
        type="range"
        aria-label="Zoom"
        min={0}
        max={1}
        step={0.01}
        value={toSlider(pxPerSecond)}
        onChange={(e) => onZoom(fromSlider(Number(e.target.value)))}
      />
      <IconButton label="Acercar" icon={<ZoomIn size={18} />} onClick={() => onZoom(pxPerSecond * 1.5)} />
    </div>
  );
}
