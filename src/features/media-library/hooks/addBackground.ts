// SPDX-License-Identifier: GPL-3.0-or-later
import { coverScale } from '@/engine';
import { toast } from '@/shared/lib/toast';
import { aspectRatio, layoutClips, loadImage, useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';
import { backgroundFileName, renderBackgroundFile, type Background } from '../lib/backgrounds';

/** Fondos que se están dibujando (evita agregarlo dos veces con un doble toque). */
const pending = new Set<string>();

/**
 * Agrega un fondo ya hecho que llena todo el cuadro: al final del video principal o, con
 * `asOverlay`, como capa en el cursor.
 * Se guarda como una imagen más del proyecto (así se guarda y exporta igual que una foto);
 * si ya estaba en el proyecto, se reutiliza en vez de volver a crearla.
 */
export async function addBackground(bg: Background, asOverlay = false): Promise<void> {
  if (pending.has(bg.id)) return;
  pending.add(bg.id);
  try {
    const store = useProjectStore.getState();
    const name = backgroundFileName(bg, store.aspect);
    let mediaId = store.media.find((m) => m.kind === 'image' && m.status === 'ready' && m.name === name)?.id;
    if (!mediaId) {
      const file = await renderBackgroundFile(bg, store.aspect);
      const id = store.addMedia(file, 'image');
      try {
        const { width, height, thumbnail } = await loadImage(id, file);
        store.updateMedia(id, { status: 'ready', image: { width, height }, thumbnail });
      } catch (err) {
        store.updateMedia(id, { status: 'unsupported', error: 'No se pudo crear el fondo.' });
        throw err;
      }
      mediaId = id;
    }
    if (!asOverlay) {
      const clipId = useProjectStore.getState().addClip(mediaId, 'cover');
      // El cursor va al fondo recién agregado, para verlo.
      const placed = layoutClips(useProjectStore.getState().clips).find((c) => c.id === clipId);
      if (placed) void usePlaybackStore.getState().player?.seek(placed.start + placed.transitionDuration + 0.01);
      return;
    }
    const overlayId = useProjectStore.getState().addImageOverlay(mediaId, usePlaybackStore.getState().currentTime);
    // Sin pasar por el historial: deshacer quita el fondo de una vez.
    if (overlayId) {
      const { aspect, media, updateOverlayLive } = useProjectStore.getState();
      const image = media.find((m) => m.id === mediaId)?.image;
      const canvas = aspectRatio(aspect);
      updateOverlayLive(overlayId, { scale: coverScale('image', image ? image.width / image.height : canvas, canvas) });
    }
  } catch (err) {
    console.warn('No se pudo agregar el fondo', err);
    toast('No se pudo agregar el fondo.');
  } finally {
    pending.delete(bg.id);
  }
}
