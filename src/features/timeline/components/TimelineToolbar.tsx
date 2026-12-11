// SPDX-License-Identifier: GPL-3.0-or-later
import { useMemo } from 'react';
import { Button } from '@/shared/ui';
import { findSplitTarget, layoutClips, useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';

export const ZOOM = { min: 8, max: 400, step: 1.5 };

interface TimelineToolbarProps {
  pxPerSecond: number;
  onZoom: (pxPerSecond: number) => void;
}

export function TimelineToolbar({ pxPerSecond, onZoom }: TimelineToolbarProps) {
  const clips = useProjectStore((s) => s.clips);
  const selectedId = useProjectStore((s) => s.selectedClipId);
  const canUndo = useProjectStore((s) => s.past.length > 0);
  const canRedo = useProjectStore((s) => s.future.length > 0);
  const { splitAt, deleteClip, undo, redo } = useProjectStore.getState();
  const currentTime = usePlaybackStore((s) => s.currentTime);

  const canSplit = useMemo(
    () => !!findSplitTarget(layoutClips(clips), selectedId, currentTime),
    [clips, selectedId, currentTime],
  );

  const zoom = (factor: number) =>
    onZoom(Math.min(ZOOM.max, Math.max(ZOOM.min, pxPerSecond * factor)));

  return (
    <div className="timeline__toolbar" role="toolbar" aria-label="Herramientas de edición">
      <Button disabled={!canSplit} onClick={() => splitAt(currentTime)} title="Dividir (Ctrl+B)">
        ✂ Dividir
      </Button>
      <Button
        disabled={!selectedId}
        onClick={() => selectedId && deleteClip(selectedId)}
        title="Eliminar (Supr)"
      >
        🗑 Eliminar
      </Button>
      <span className="timeline__sep" />
      <Button disabled={!canUndo} onClick={undo} title="Deshacer (Ctrl+Z)" aria-label="Deshacer">
        ↶
      </Button>
      <Button disabled={!canRedo} onClick={redo} title="Rehacer (Ctrl+Shift+Z)" aria-label="Rehacer">
        ↷
      </Button>
      <span className="timeline__spacer" />
      <Button onClick={() => zoom(1 / ZOOM.step)} aria-label="Alejar">
        −
      </Button>
      <Button onClick={() => zoom(ZOOM.step)} aria-label="Acercar">
        +
      </Button>
    </div>
  );
}
