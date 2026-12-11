// SPDX-License-Identifier: GPL-3.0-or-later
import { useCallback } from 'react';
import { UnsupportedMediaError } from '@/engine';
import { loadImage, sourcePool, useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';

/**
 * Importa archivos.
 * - Videos: se abren con el camino rápido (WebCodecs) y se agregan al final de la pista principal.
 * - Imágenes: se agregan como capa en el instante donde está el cursor.
 */
export function useImportMedia() {
  const addMedia = useProjectStore((s) => s.addMedia);
  const updateMedia = useProjectStore((s) => s.updateMedia);
  const addClip = useProjectStore((s) => s.addClip);
  const addImageOverlay = useProjectStore((s) => s.addImageOverlay);

  return useCallback(
    async (files: File[]) => {
      for (const file of files) {
        if (file.type.startsWith('image/')) {
          const id = addMedia(file, 'image');
          try {
            const { width, height, thumbnail } = await loadImage(id, file);
            updateMedia(id, { status: 'ready', image: { width, height }, thumbnail });
            addImageOverlay(id, usePlaybackStore.getState().currentTime);
          } catch {
            updateMedia(id, { status: 'unsupported', error: 'No se pudo leer la imagen.' });
          }
          continue;
        }

        const id = addMedia(file, 'video');
        try {
          const source = await sourcePool.load(id, file);
          const thumbnail = (await source.thumbnail()) ?? undefined;
          updateMedia(id, { status: 'ready', info: source.info, thumbnail });
          addClip(id);
        } catch (err) {
          // TODO (paso futuro): convertir a proxy con FFmpeg.wasm en vez de rechazarlo.
          const message =
            err instanceof UnsupportedMediaError ? err.message : 'No se pudo leer el archivo.';
          updateMedia(id, { status: 'unsupported', error: message });
        }
      }
    },
    [addMedia, updateMedia, addClip, addImageOverlay],
  );
}
