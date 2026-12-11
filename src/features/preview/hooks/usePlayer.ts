// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, type RefObject } from 'react';
import { Renderer2D, TimelinePlayer, type Composition } from '@/engine';
import { layoutClips, sourcePool, useProjectStore, type Clip } from '@/features/project';
import { usePlaybackStore } from '../store';

/** Resolución del lienzo del proyecto (16:9). Los videos de otra proporción se ven con bandas. */
const PROJECT_SIZE = { width: 1280, height: 720 };

function toComposition(clips: Clip[]): Composition {
  const placed = layoutClips(clips);
  return {
    clips: placed.map((c) => ({ id: c.id, sourceId: c.mediaId, start: c.start, in: c.in, out: c.out })),
    duration: placed.at(-1)?.end ?? 0,
  };
}

/**
 * Crea el reproductor del motor sobre el canvas y lo mantiene sincronizado con los clips del
 * proyecto. Publica el tiempo actual en usePlaybackStore para la línea de tiempo.
 */
export function useTimelinePlayer(canvasRef: RefObject<HTMLCanvasElement | null>) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new Renderer2D(canvas);
    renderer.setResolution(PROJECT_SIZE.width, PROJECT_SIZE.height);
    const player = new TimelinePlayer(renderer, (id) => sourcePool.get(id));

    const offPlayer = player.onChange(({ currentTime, playing }) =>
      usePlaybackStore.setState({ currentTime, playing }),
    );
    const apply = (clips: Clip[]) => {
      const comp = toComposition(clips);
      usePlaybackStore.setState({ duration: comp.duration });
      player.setComposition(comp);
    };

    apply(useProjectStore.getState().clips);
    const offStore = useProjectStore.subscribe((state, prev) => {
      if (state.clips !== prev.clips) apply(state.clips);
    });
    usePlaybackStore.setState({ player });

    return () => {
      offStore();
      offPlayer();
      player.dispose();
      usePlaybackStore.setState({ player: null, playing: false });
    };
  }, [canvasRef]);
}
