// SPDX-License-Identifier: GPL-3.0-or-later
import { FilePicker, Panel } from '@/shared/ui';
import { formatTime } from '@/shared/lib/time';
import { useProjectStore } from '@/features/project';
import { useImportMedia } from '../hooks/useImportMedia';

export function MediaLibrary() {
  const media = useProjectStore((s) => s.media);
  const addClip = useProjectStore((s) => s.addClip);
  const importMedia = useImportMedia();

  return (
    <Panel title="Medios">
      <FilePicker label="Importar video" accept="video/*" multiple onFiles={importMedia} />
      <ul className="media-list">
        {media.map((m) => (
          <li key={m.id}>
            <button
              className="media-item"
              disabled={m.status !== 'ready'}
              title="Agregar a la línea de tiempo"
              onClick={() => addClip(m.id)}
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
                  {m.status === 'ready' && m.info && `${formatTime(m.info.duration)} · ${m.info.codec}`}
                  {m.status === 'unsupported' && m.error}
                </span>
              </span>
              {m.status === 'ready' && <span className="media-item__add">+</span>}
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
