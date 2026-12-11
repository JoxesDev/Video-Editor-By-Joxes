// SPDX-License-Identifier: GPL-3.0-or-later
import { useCallback } from 'react';
import { createProxy, needsProxy, UnsupportedMediaError } from '@/engine';
import { toast } from '@/shared/lib/toast';
import { loadImage, sourcePool, useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';

// Las copias livianas se crean de a una, en segundo plano: mientras tanto se edita con el original.
let proxyQueue: Promise<void> = Promise.resolve();

function queueProxy(id: string, file: File): void {
  const { updateMedia } = useProjectStore.getState();
  updateMedia(id, { proxy: { status: 'building', progress: 0 } });
  proxyQueue = proxyQueue.then(async () => {
    const media = useProjectStore.getState().media.find((m) => m.id === id);
    if (!media?.info) return;
    let shown = 0;
    try {
      const blob = await createProxy(file, media.info, (p) => {
        // Se actualiza la interfaz cada 2 % para no redibujar de más.
        if (p - shown >= 0.02) {
          shown = p;
          updateMedia(id, { proxy: { status: 'building', progress: p } });
        }
      });
      await sourcePool.setProxy(id, blob);
      updateMedia(id, { proxy: { status: 'ready', progress: 1 } });
      usePlaybackStore.getState().player?.refreshSources();
      toast(`${media.name}: listo para editar fluido`);
    } catch (err) {
      console.warn('No se pudo crear la copia liviana', err);
      updateMedia(id, { proxy: { status: 'failed', progress: 0 } });
    }
  });
}

/**
 * Importa archivos.
 * - Videos: se abren con el camino rápido (WebCodecs) y se agregan al final de la pista principal.
 *   Si son pesados (más de 720p o de 30 fps), se crea una copia liviana para editar.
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
          if (needsProxy(source.info)) queueProxy(id, file);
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
