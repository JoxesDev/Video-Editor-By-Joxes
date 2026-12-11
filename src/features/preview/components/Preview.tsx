// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useRef } from 'react';
import { useProjectStore } from '@/features/project';
import { useTimelinePlayer } from '../hooks/usePlayer';
import { usePlaybackStore } from '../store';

/** Vista previa del proyecto. Los controles de reproducción están en el panel de acciones. */
export function Preview() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useTimelinePlayer(canvasRef);
  const player = usePlaybackStore((s) => s.player);
  const isEmpty = useProjectStore((s) => s.clips.length === 0);

  // Atajo: barra espaciadora para reproducir/pausar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && player && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        player.toggle();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [player]);

  return (
    <div className="preview">
      <canvas ref={canvasRef} className="preview__canvas" />
      {isEmpty && <p className="preview__empty">Agrega un video para empezar</p>}
    </div>
  );
}
