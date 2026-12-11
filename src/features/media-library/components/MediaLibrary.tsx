// SPDX-License-Identifier: GPL-3.0-or-later
import { Plus } from 'lucide-react';
import { FilePicker } from '@/shared/ui';
import { formatTime } from '@/shared/lib/time';
import { useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';
import { useImportMedia } from '../hooks/useImportMedia';

/** Contenido de la biblioteca: importar y volver a agregar medios a la línea de tiempo. */
export function MediaLibrary() {
  const media = useProjectStore((s) => s.media);
  const addClip = useProjectStore((s) => s.addClip);
  const addImageOverlay = useProjectStore((s) => s.addImageOverlay);
  const importMedia = useImportMedia();

  return (
    <div className="media-library">
      <FilePicker label="Importar video o imagen" accept="video/*,image/*" multiple onFiles={importMedia} />
      {media.length === 0 && <p className="muted">Todavía no hay medios en el proyecto.</p>}
      <ul className="media-list">
        {media.map((m) => (
          <li key={m.id}>
            <button
              className="media-item"
              disabled={m.status !== 'ready'}
              title="Agregar a la línea de tiempo"
              onClick={() =>
                m.kind === 'image' ? addImageOverlay(m.id, usePlaybackStore.getState().currentTime) : addClip(m.id)
              }
            >
              {m.thumbnail ? (
                <img className="media-item__thumb" src={m.thumbnail} alt="" />
              ) : (
                <span className="media-item__thumb" />
              )}
              <span className="media-item__text">
                <span className="media-item__name">{m.name}</span>
                <span className="media-item__meta">
                  {m.status === 'loading' && 'Leyendo…'}
                  {m.status === 'ready' && m.kind === 'image' && m.image && `Imagen · ${m.image.width}×${m.image.height}`}
                  {m.status === 'ready' &&
                    m.info &&
                    `${formatTime(m.info.duration)} · ${m.info.codec}${m.info.hasAudio ? '' : ' · sin audio'}`}
                  {m.proxy?.status === 'building' && ` · optimizando ${Math.round(m.proxy.progress * 100)} %`}
                  {m.status === 'unsupported' && m.error}
                </span>
              </span>
              {m.status === 'ready' && <Plus className="media-item__add" size={20} />}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
