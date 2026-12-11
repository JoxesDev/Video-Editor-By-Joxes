// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useRef } from 'react';
import { Clapperboard } from 'lucide-react';
import { useProjectStore } from '@/features/project';
import { useTimelinePlayer } from '../hooks/usePlayer';
import { usePlaybackStore } from '../store';
import { OverlayLayer } from './OverlayLayer';

/** Vista previa del proyecto. Los controles de reproducción están en el panel de acciones. */
export function Preview({ onEditOverlay }: { onEditOverlay?: (id: string) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useTimelinePlayer(canvasRef);
  const player = usePlaybackStore((s) => s.player);
  const isEmpty = useProjectStore((s) => s.clips.length === 0 && s.overlays.length === 0);

  // Atajo: barra espaciadora para reproducir/pausar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && player && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        player.toggle();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [player]);

  return (
    <div className="preview">
      <canvas ref={canvasRef} className={`preview__canvas ${isEmpty ? 'is-hidden' : ''}`} />
      {!isEmpty && <OverlayLayer canvasRef={canvasRef} onEditOverlay={onEditOverlay} />}
      {isEmpty && (
        <div className="preview__empty">
          <Clapperboard size={36} strokeWidth={1.5} />
          <p>Tu video aparecerá aquí</p>
        </div>
      )}
    </div>
  );
}
