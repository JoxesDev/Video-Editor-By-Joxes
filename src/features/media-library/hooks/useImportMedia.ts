// SPDX-License-Identifier: GPL-3.0-or-later
import { useCallback } from 'react';
import { UnsupportedMediaError, VideoSource } from '@/engine';
import { useProjectStore } from '@/features/project';

/** Importa archivos: lee sus metadatos con el camino rápido (WebCodecs). */
export function useImportMedia() {
  const addMedia = useProjectStore((s) => s.addMedia);
  const updateMedia = useProjectStore((s) => s.updateMedia);
  const setActiveMedia = useProjectStore((s) => s.setActiveMedia);

  return useCallback(
    async (files: File[]) => {
      for (const file of files) {
        const id = addMedia(file);
        try {
          const source = await VideoSource.open(file);
          updateMedia(id, { status: 'ready', info: source.info });
          source.dispose();
          if (!useProjectStore.getState().activeMediaId) setActiveMedia(id);
        } catch (err) {
          // TODO (paso futuro): convertir a proxy con FFmpeg.wasm en vez de rechazarlo.
          const message =
            err instanceof UnsupportedMediaError ? err.message : 'No se pudo leer el archivo.';
          updateMedia(id, { status: 'unsupported', error: message });
        }
      }
    },
    [addMedia, updateMedia, setActiveMedia],
  );
}
