// SPDX-License-Identifier: GPL-3.0-or-later
import { useMemo } from 'react';
import { canSplitOverlay, findSplitTarget, layoutClips, useProjectStore } from '@/features/project';
import { usePlaybackStore } from '../store';

/**
 * ¿Se puede dividir en el cursor? Devuelve solo el sí/no: el componente se vuelve a dibujar
 * cuando cambia la respuesta, no en cada cuadro mientras se reproduce (el tiempo cambia 60
 * veces por segundo). Para dividir, leer el tiempo con usePlaybackStore.getState().
 */
export function useCanSplitClip(clipId: string | null): boolean {
  const clips = useProjectStore((s) => s.clips);
  const placed = useMemo(() => layoutClips(clips), [clips]);
  return usePlaybackStore((s) => !!findSplitTarget(placed, clipId, s.currentTime));
}

/** Lo mismo para un clip de la pista de audio (deja al menos 0.2 s a cada lado). */
export function useCanSplitAudio(audioId: string | null): boolean {
  const a = useProjectStore((s) => s.audioClips.find((x) => x.id === audioId));
  return usePlaybackStore((s) => !!a && s.currentTime > a.start + 0.2 && s.currentTime < a.start + (a.out - a.in) - 0.2);
}

/** Lo mismo para una capa. */
export function useCanSplitOverlay(overlayId: string | null): boolean {
  const o = useProjectStore((s) => s.overlays.find((x) => x.id === overlayId));
  return usePlaybackStore((s) => !!o && canSplitOverlay(o, s.currentTime));
}

/** ¿Se puede dividir lo seleccionado (audio, capa o clip)? Sin selección, el clip bajo el cursor. */
export function useCanSplitSelected(): boolean {
  const clipId = useProjectStore((s) => s.selectedClipId);
  const overlayId = useProjectStore((s) => s.selectedOverlayId);
  const audioId = useProjectStore((s) => s.selectedAudioId);
  const clip = useCanSplitClip(clipId);
  const overlay = useCanSplitOverlay(overlayId);
  const audio = useCanSplitAudio(audioId);
  return audioId ? audio : overlayId ? overlay : clip;
}

/** Tiempo actual sin suscribirse (para usarlo al tocar un botón). */
export const nowTime = (): number => usePlaybackStore.getState().currentTime;
