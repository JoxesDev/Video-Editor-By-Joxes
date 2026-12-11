// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useState, type RefObject } from 'react';
import { Player, Renderer2D, VideoSource } from '@/engine';

interface PlayerState {
  player: Player | null;
  currentTime: number;
  playing: boolean;
  error: string | null;
}

/** Crea un Player del motor para el archivo dado y expone su estado a React. */
export function usePlayer(file: File | null, canvasRef: RefObject<HTMLCanvasElement | null>) {
  const [state, setState] = useState<PlayerState>({
    player: null,
    currentTime: 0,
    playing: false,
    error: null,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!file || !canvas) return;

    let cancelled = false;
    let source: VideoSource | null = null;
    let player: Player | null = null;

    (async () => {
      try {
        source = await VideoSource.open(file);
        if (cancelled) return source.dispose();
        player = new Player(source, new Renderer2D(canvas));
        player.onChange(({ currentTime, playing }) =>
          setState((s) => ({ ...s, currentTime, playing })),
        );
        setState({ player, currentTime: 0, playing: false, error: null });
        await player.seek(0); // muestra el primer frame
      } catch (err) {
        if (!cancelled) setState((s) => ({ ...s, error: String(err) }));
      }
    })();

    return () => {
      cancelled = true;
      player?.dispose();
      source?.dispose();
      setState({ player: null, currentTime: 0, playing: false, error: null });
    };
  }, [file, canvasRef]);

  return state;
}
