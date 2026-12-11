// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useRef } from 'react';
import { Button, Slider } from '@/shared/ui';
import { formatTime } from '@/shared/lib/time';
import { useFullscreen } from '@/shared/hooks/useFullscreen';
import { useProjectStore } from '@/features/project';
import { useTimelinePlayer } from '../hooks/usePlayer';
import { usePlaybackStore } from '../store';

export function Preview() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useTimelinePlayer(canvasRef);

  const player = usePlaybackStore((s) => s.player);
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const duration = usePlaybackStore((s) => s.duration);
  const playing = usePlaybackStore((s) => s.playing);
  const isEmpty = useProjectStore((s) => s.clips.length === 0);
  const fullscreen = useFullscreen();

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
      <div className="preview__stage">
        <canvas ref={canvasRef} className="preview__canvas" />
        {isEmpty && <p className="preview__empty">Importa un video para empezar</p>}
      </div>
      <div className="preview__controls">
        <Button variant="primary" disabled={!player || isEmpty} onClick={() => player?.toggle()}>
          {playing ? '❚❚ Pausa' : '▶ Reproducir'}
        </Button>
        <Slider
          label="Posición"
          value={currentTime}
          max={duration || 1}
          disabled={!player || isEmpty}
          onChange={(t) => void player?.seek(t)}
        />
        <span className="preview__time">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>
        {fullscreen.supported && (
          <Button
            aria-label={fullscreen.isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            onClick={fullscreen.toggle}
          >
            {fullscreen.isFullscreen ? '⤡' : '⤢'}
          </Button>
        )}
      </div>
    </div>
  );
}
