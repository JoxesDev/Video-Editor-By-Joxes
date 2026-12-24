// SPDX-License-Identifier: GPL-3.0-or-later
import { useCallback } from 'react';
import { loadProxyMaker, needsProxy, UnsupportedMediaError } from '@/engine';
import { toast } from '@/shared/lib/toast';
import { loadAudio, loadImage, proxyListeners, sourcePool, useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';

/** Por tipo o por extensión (algunos teléfonos no informan el tipo de los .m4a o .opus). */
const isAudioFile = (f: File) =>
  f.type.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|weba)$/i.test(f.name);

// Las copias livianas se crean de a una, en segundo plano: mientras tanto se edita con el original.
let proxyQueue: Promise<void> = Promise.resolve();

/**
 * Crea la copia liviana de un video si le hace falta y todavía no tiene (o se está creando).
 * `forOverlay`: el video se usa como capa, que pide la copia desde menor resolución.
 */
export function ensureProxy(id: string, forOverlay = false): void {
  const media = useProjectStore.getState().media.find((m) => m.id === id);
  if (!media?.info || media.proxy?.status === 'building' || media.proxy?.status === 'ready') return;
  if (needsProxy(media.info, forOverlay)) queueProxy(id, media.file);
}

function queueProxy(id: string, file: File): void {
  const { updateMedia } = useProjectStore.getState();
  updateMedia(id, { proxy: { status: 'building', progress: 0 } });
  proxyQueue = proxyQueue.then(async () => {
    const media = useProjectStore.getState().media.find((m) => m.id === id);
    if (!media?.info) return;
    let shown = 0;
    try {
      const createProxy = await loadProxyMaker();
      const blob = await createProxy(file, media.info, (p) => {
        // Se actualiza la interfaz cada 2 % para no redibujar de más.
        if (p - shown >= 0.02) {
          shown = p;
          updateMedia(id, { proxy: { status: 'building', progress: p } });
        }
      });
      // Si el video se quitó del proyecto mientras se creaba la copia, no se abre.
      if (!useProjectStore.getState().media.some((m) => m.id === id)) return;
      await sourcePool.setProxy(id, blob);
      updateMedia(id, { proxy: { status: 'ready', progress: 1 } });
      for (const listener of proxyListeners) listener(id, blob);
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
 * - Imágenes: igual que los videos, al final de la pista principal.
 * - Con `asOverlay`, videos e imágenes van como capa sobre el video principal, en el cursor.
 */
export function useImportMedia() {
  const addMedia = useProjectStore((s) => s.addMedia);
  const updateMedia = useProjectStore((s) => s.updateMedia);
  const addClip = useProjectStore((s) => s.addClip);
  const addImageOverlay = useProjectStore((s) => s.addImageOverlay);
  const addVideoOverlay = useProjectStore((s) => s.addVideoOverlay);
  const addAudioClip = useProjectStore((s) => s.addAudioClip);

  return useCallback(
    /**
     * `asAudio`: usar solo el sonido (música, o el audio de un video).
     * `asOverlay`: los videos e imágenes van como capa sobre el video principal.
     */
    async (files: File[], { asAudio = false, asOverlay = false }: { asAudio?: boolean; asOverlay?: boolean } = {}) => {
      for (const file of files) {
        if (asAudio || isAudioFile(file)) {
          const id = addMedia(file, 'audio');
          try {
            const source = await loadAudio(id, file);
            updateMedia(id, { status: 'ready', audio: source.info });
            addAudioClip(id, usePlaybackStore.getState().currentTime);
          } catch (err) {
            const message =
              err instanceof UnsupportedMediaError ? err.message : 'No se pudo leer el audio.';
            updateMedia(id, { status: 'unsupported', error: message });
            toast(`${file.name}: ${message}`);
          }
          continue;
        }
        if (file.type.startsWith('image/')) {
          const id = addMedia(file, 'image');
          try {
            const { width, height, thumbnail } = await loadImage(id, file);
            updateMedia(id, { status: 'ready', image: { width, height }, thumbnail });
            if (asOverlay) addImageOverlay(id, usePlaybackStore.getState().currentTime);
            else addClip(id);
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
          if (asOverlay) addVideoOverlay(id, usePlaybackStore.getState().currentTime);
          else addClip(id);
          ensureProxy(id, asOverlay);
        } catch (err) {
          // TODO (paso futuro): convertir a proxy con FFmpeg.wasm en vez de rechazarlo.
          const message =
            err instanceof UnsupportedMediaError ? err.message : 'No se pudo leer el archivo.';
          updateMedia(id, { status: 'unsupported', error: message });
        }
      }
    },
    [addMedia, updateMedia, addClip, addImageOverlay, addVideoOverlay, addAudioClip],
  );
}
