// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, type RefObject } from 'react';
import { Renderer2D, TimelinePlayer } from '@/engine';
import { buildComposition, getImage, projectDuration, sourcePool, useProjectStore } from '@/features/project';
import { usePlaybackStore } from '../store';

/** Resolución del lienzo del proyecto (16:9). Los videos de otra proporción se ven con bandas. */
export const PROJECT_SIZE = { width: 1280, height: 720 };

/**
 * Crea el reproductor del motor sobre el canvas y lo mantiene sincronizado con los clips del
 * proyecto. Publica el tiempo actual en usePlaybackStore para la línea de tiempo.
 */
export function useTimelinePlayer(canvasRef: RefObject<HTMLCanvasElement | null>) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new Renderer2D(canvas, getImage);
    renderer.setResolution(PROJECT_SIZE.width, PROJECT_SIZE.height);
    const player = new TimelinePlayer(renderer, (id) => sourcePool.get(id));

    const offPlayer = player.onChange(({ currentTime, playing }) =>
      usePlaybackStore.setState({ currentTime, playing }),
    );
    const { clips, overlays } = useProjectStore.getState();
    const comp = buildComposition(clips, overlays);
    usePlaybackStore.setState({ duration: comp.duration });
    player.setComposition(comp);

    const offStore = useProjectStore.subscribe((state, prev) => {
      if (state.clips !== prev.clips) {
        // Cambiaron los clips: hay que volver a decodificar el cuadro.
        const next = buildComposition(state.clips, state.overlays);
        usePlaybackStore.setState({ duration: next.duration });
        player.setComposition(next);
      } else if (state.overlays !== prev.overlays) {
        // Solo cambiaron las capas: se redibuja sin decodificar (rápido al arrastrar o escribir).
        const duration = projectDuration(state.clips, state.overlays);
        usePlaybackStore.setState({ duration });
        player.setOverlays(state.overlays, duration);
      }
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
