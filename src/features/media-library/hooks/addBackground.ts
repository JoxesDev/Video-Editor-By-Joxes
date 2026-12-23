// SPDX-License-Identifier: GPL-3.0-or-later
import { coverScale } from '@/engine';
import { toast } from '@/shared/lib/toast';
import { aspectRatio, loadImage, useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';
import { backgroundFileName, renderBackgroundFile, type Background } from '../lib/backgrounds';

/** Fondos que se están dibujando (evita agregarlo dos veces con un doble toque). */
const pending = new Set<string>();

/**
 * Agrega un fondo ya hecho en el cursor, como capa de imagen que llena todo el cuadro.
 * Se guarda como una imagen más del proyecto (así se guarda y exporta igual que una foto);
 * si ya estaba en el proyecto, se reutiliza en vez de volver a crearla.
 */
export async function addBackground(bg: Background): Promise<void> {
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
