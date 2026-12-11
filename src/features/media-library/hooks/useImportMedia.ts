// SPDX-License-Identifier: GPL-3.0-or-later
import { useCallback } from 'react';
import { UnsupportedMediaError } from '@/engine';
import { sourcePool, useProjectStore } from '@/features/project';

/** Importa archivos: los abre con el camino rápido (WebCodecs) y los agrega a la línea de tiempo. */
export function useImportMedia() {
  const addMedia = useProjectStore((s) => s.addMedia);
  const updateMedia = useProjectStore((s) => s.updateMedia);
  const addClip = useProjectStore((s) => s.addClip);

  return useCallback(
    async (files: File[]) => {
      for (const file of files) {
        const id = addMedia(file);
        try {
          const source = await sourcePool.load(id, file);
          const thumbnail = (await source.thumbnail()) ?? undefined;
          updateMedia(id, { status: 'ready', info: source.info, thumbnail });
          addClip(id);
          // La forma de onda tarda un poco más: se calcula sin bloquear la importación.
          void source.waveform().then((waveform) => waveform && updateMedia(id, { waveform }));
        } catch (err) {
          // TODO (paso futuro): convertir a proxy con FFmpeg.wasm en vez de rechazarlo.
          const message =
            err instanceof UnsupportedMediaError ? err.message : 'No se pudo leer el archivo.';
          updateMedia(id, { status: 'unsupported', error: message });
        }
      }
    },
    [addMedia, updateMedia, addClip],
  );
}
