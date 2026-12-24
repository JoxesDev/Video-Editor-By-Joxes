// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, type RefObject } from 'react';
import { Renderer2D, TimelinePlayer } from '@/engine';
import { aspectRatio, buildComposition, canvasSize, getImage, projectDuration, resolveAudio, sourcePool, useProjectStore } from '@/features/project';
import { usePlaybackStore } from '../store';

/** Lado corto de las resoluciones de la vista previa (la exportación usa la que se elija al exportar). */
const PREVIEW_SIDES = [360, 480, 540, 720];

/**
 * Resolución de la vista previa según su tamaño en pantalla: no tiene sentido dibujar 1280×720
 * si se ve en un rectángulo de 390×220 en el celular. Las capas son relativas al lienzo, así que
 * se ven igual a cualquier resolución.
 */
function previewSize(canvas: HTMLCanvasElement): [number, number] {
  const box = (canvas.parentElement ?? canvas).getBoundingClientRect();
  const { aspect } = useProjectStore.getState();
  const cssWidth = Math.min(box.width, box.height * aspectRatio(aspect));
  const needed = cssWidth * Math.min(window.devicePixelRatio || 1, 2);
  const sizes = PREVIEW_SIDES.map((side) => canvasSize(aspect, side));
  const { width, height } = sizes.find((s) => s.width >= needed) ?? sizes.at(-1)!;
  return [width, height];
}

/**
 * Crea el reproductor del motor sobre el canvas y lo mantiene sincronizado con los clips del
 * proyecto. Publica el tiempo actual en usePlaybackStore para la línea de tiempo.
 */
export function useTimelinePlayer(canvasRef: RefObject<HTMLCanvasElement | null>) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new Renderer2D(canvas, getImage);
    renderer.setResolution(...previewSize(canvas));
    renderer.fit = useProjectStore.getState().fit;
    const player = new TimelinePlayer(renderer, (id) => sourcePool.preview(id), resolveAudio);

    // La resolución del lienzo sigue al tamaño en pantalla (en el celular, la mitad de píxeles).
    let resizeTimer = 0;
    const ro = new ResizeObserver(() => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => player.setResolution(...previewSize(canvas)), 200);
    });
    ro.observe(canvas.parentElement ?? canvas);

    const offPlayer = player.onChange(({ currentTime, playing }) =>
      usePlaybackStore.setState({ currentTime, playing }),
    );
    const { clips, overlays, audioClips } = useProjectStore.getState();
    const comp = buildComposition(clips, overlays, audioClips);
    usePlaybackStore.setState({ duration: comp.duration });
    player.setComposition(comp);

    const offStore = useProjectStore.subscribe((state, prev) => {
      if (state.aspect !== prev.aspect) player.setResolution(...previewSize(canvas));
      if (state.fit !== prev.fit) player.setFit(state.fit);
      if (state.clips !== prev.clips) {
        // Cambiaron los clips: hay que volver a decodificar el cuadro.
        const next = buildComposition(state.clips, state.overlays, state.audioClips);
        usePlaybackStore.setState({ duration: next.duration });
        player.setComposition(next);
        return;
      }
      if (state.overlays !== prev.overlays) {
        // Solo cambiaron las capas: se redibuja sin decodificar (rápido al arrastrar o escribir).
        const duration = projectDuration(state.clips, state.overlays, state.audioClips);
        usePlaybackStore.setState({ duration });
        player.setOverlays(state.overlays, duration);
      }
      if (state.audioClips !== prev.audioClips) {
        const next = buildComposition(state.clips, state.overlays, state.audioClips);
        usePlaybackStore.setState({ duration: next.duration });
        player.setAudioTrack(next.audio ?? [], next.duration);
      }
    });
    usePlaybackStore.setState({ player });

    return () => {
      ro.disconnect();
      window.clearTimeout(resizeTimer);
      offStore();
      offPlayer();
      player.dispose();
      renderer.dispose();
      usePlaybackStore.setState({ player: null, playing: false });
    };
  }, [canvasRef]);
}
