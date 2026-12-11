// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useRef } from 'react';
import { Button, Slider } from '@/shared/ui';
import { formatTime } from '@/shared/lib/time';
import { useFullscreen } from '@/shared/hooks/useFullscreen';
import { selectActiveMedia, useProjectStore } from '@/features/project';
import { usePlayer } from '../hooks/usePlayer';

export function Preview() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const active = useProjectStore(selectActiveMedia);
  const { player, currentTime, playing, error } = usePlayer(active?.file ?? null, canvasRef);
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

  const duration = player?.duration ?? 0;

  return (
    <div className="preview">
      <div className="preview__stage">
        <canvas ref={canvasRef} className="preview__canvas" />
        {!active && <p className="preview__empty">Importa un video para empezar</p>}
        {error && <p className="preview__error">{error}</p>}
      </div>
      <div className="preview__controls">
        <Button variant="primary" disabled={!player} onClick={() => player?.toggle()}>
          {playing ? '❚❚ Pausa' : '▶ Reproducir'}
        </Button>
        <Slider
          label="Posición"
          value={currentTime}
          max={duration || 1}
          disabled={!player}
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
