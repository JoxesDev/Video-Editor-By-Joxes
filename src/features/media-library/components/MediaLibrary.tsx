// SPDX-License-Identifier: GPL-3.0-or-later
import { FilePicker, Panel } from '@/shared/ui';
import { formatTime } from '@/shared/lib/time';
import { useProjectStore } from '@/features/project';
import { useImportMedia } from '../hooks/useImportMedia';

export function MediaLibrary() {
  const media = useProjectStore((s) => s.media);
  const activeId = useProjectStore((s) => s.activeMediaId);
  const setActive = useProjectStore((s) => s.setActiveMedia);
  const importMedia = useImportMedia();

  return (
    <Panel title="Medios">
      <FilePicker label="Importar video" accept="video/*" multiple onFiles={importMedia} />
      <ul className="media-list">
        {media.map((m) => (
          <li key={m.id}>
            <button
              className={`media-item ${m.id === activeId ? 'is-active' : ''}`}
              disabled={m.status !== 'ready'}
              onClick={() => setActive(m.id)}
            >
              <span className="media-item__name">{m.name}</span>
              <span className="media-item__meta">
                {m.status === 'loading' && 'Leyendo…'}
                {m.status === 'ready' &&
                  m.info &&
                  `${m.info.width}×${m.info.height} · ${formatTime(m.info.duration)} · ${m.info.codec}`}
                {m.status === 'unsupported' && m.error}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
