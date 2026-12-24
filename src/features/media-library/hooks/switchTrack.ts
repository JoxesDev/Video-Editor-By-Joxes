// SPDX-License-Identifier: GPL-3.0-or-later
// Pasar un video o una imagen de capa a video principal y al revés.
import { hasChroma } from '@/engine';
import { toast } from '@/shared/lib/toast';
import { layoutClips, useProjectStore, type Overlay } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';
import { ensureProxy } from './useImportMedia';

/** Solo los videos y las imágenes pueden ir en el video principal. */
export const canGoToMain = (o: Overlay): boolean => o.kind === 'video' || o.kind === 'image';

/** Si el cursor quedó fuera de lo que se movió, se lleva a su inicio para seguir viéndolo. */
function showRange(start: number, end: number): void {
  const { player, currentTime } = usePlaybackStore.getState();
  if (currentTime < start || currentTime >= end) void player?.seek(start + 0.01);
}

export function layerToMain(overlayId: string): void {
  const before = useProjectStore.getState().overlays.find((o) => o.id === overlayId);
  const clipId = useProjectStore.getState().overlayToClip(overlayId);
  if (!before || !clipId) return;
  const placed = layoutClips(useProjectStore.getState().clips).find((c) => c.id === clipId);
  if (placed) showRange(placed.start, placed.end);
  // Lo que solo existe en las capas se pierde: se avisa (se recupera con Deshacer).
  const lost = [
    (before.anim?.in || before.anim?.loop || before.anim?.out) && 'animación',
    hasChroma(before.chroma) && 'chroma key',
    before.opacity < 1 && 'opacidad',
    before.blend && before.blend !== 'normal' && 'combinación',
  ].filter(Boolean);
  toast(lost.length ? `Ahora está en el video principal, sin su ${lost.join(', ')}` : 'Ahora está en el video principal');
}

export function clipToLayer(clipId: string): void {
  const overlayId = useProjectStore.getState().clipToOverlay(clipId);
  const layer = useProjectStore.getState().overlays.find((o) => o.id === overlayId);
  if (!layer) return;
  if (layer.kind === 'video') ensureProxy(layer.videoId, true); // las capas usan la copia liviana antes
  showRange(layer.start, layer.start + layer.duration);
  toast('Ahora es una capa');
}
