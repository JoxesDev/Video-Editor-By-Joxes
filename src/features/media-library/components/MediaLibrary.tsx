// SPDX-License-Identifier: GPL-3.0-or-later
import { useState } from 'react';
import { Layers, Music, Plus } from 'lucide-react';
import { AUDIO_ACCEPT } from '@/shared/lib/media';
import { FilePicker } from '@/shared/ui';
import { formatTime } from '@/shared/lib/time';
import { useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';
import { ensureProxy, useImportMedia } from '../hooks/useImportMedia';
import { isBackgroundFile } from '../lib/backgrounds';
import { BackgroundLibrary } from './BackgroundLibrary';

/**
 * Contenido de la biblioteca: importar y volver a agregar medios a la línea de tiempo,
 * y fondos ya hechos. `onAdded`: al agregar un fondo (el celular cierra la hoja para verlo).
 */
export function MediaLibrary({ onAdded, backgroundTarget }: { onAdded?: () => void; backgroundTarget?: 'main' | 'overlay' }) {
  const [tab, setTab] = useState<'mine' | 'backgrounds'>('mine');
  const media = useProjectStore((s) => s.media);
  const addClip = useProjectStore((s) => s.addClip);
  const importMedia = useImportMedia();

  return (
    <div className="media-library">
      <div className="segmented" role="tablist" aria-label="Biblioteca">
        <button
          role="tab"
          aria-selected={tab === 'mine'}
          className={`segmented__item ${tab === 'mine' ? 'is-active' : ''}`}
          onClick={() => setTab('mine')}
        >
          Mis medios
        </button>
        <button
          role="tab"
          aria-selected={tab === 'backgrounds'}
          className={`segmented__item ${tab === 'backgrounds' ? 'is-active' : ''}`}
          onClick={() => setTab('backgrounds')}
        >
          Fondos
        </button>
      </div>
      {tab === 'backgrounds' ? (
        <BackgroundLibrary onAdded={onAdded} target={backgroundTarget} />
      ) : (
        <>
          <FilePicker
            label="Importar video, imagen o audio"
            accept={`video/*,image/*,${AUDIO_ACCEPT}`}
            multiple
            onFiles={(f) => void importMedia(f)}
          />
          {media.length === 0 && <p className="muted">Todavía no hay medios en el proyecto.</p>}
          <ul className="media-list">
            {media.map((m) => (
              <li key={m.id} className="media-list__row">
                <button
                  className="media-item"
                  disabled={m.status !== 'ready'}
                  title={m.kind === 'audio' ? 'Agregar a la pista de audio' : 'Agregar al video principal'}
                  onClick={() => {
                    if (m.kind === 'audio') useProjectStore.getState().addAudioClip(m.id, usePlaybackStore.getState().currentTime);
                    else if (isBackgroundFile(m.name)) addClip(m.id, 'cover');
                    else addClip(m.id);
                  }}
                >
                  {m.kind === 'audio' ? (
                    <span className="media-item__thumb media-item__thumb--audio">
                      <Music size={22} />
                    </span>
                  ) : m.thumbnail ? (
                    <img className="media-item__thumb" src={m.thumbnail} alt="" />
                  ) : (
                    <span className="media-item__thumb" />
                  )}
                  <span className="media-item__text">
                    <span className="media-item__name">{m.name}</span>
                    <span className="media-item__meta">
                      {m.status === 'loading' && 'Leyendo…'}
                      {m.status === 'ready' &&
                        m.kind === 'image' &&
                        m.image &&
                        `Imagen · ${m.image.width}×${m.image.height}`}
                      {m.status === 'ready' && m.audio && `Audio · ${formatTime(m.audio.duration)} · ${m.audio.codec}`}
                      {m.status === 'ready' &&
                        m.info &&
                        `${formatTime(m.info.duration)} · ${m.info.codec}${m.info.hasAudio ? '' : ' · sin audio'}`}
                      {m.proxy?.status === 'building' && ` · optimizando ${Math.round(m.proxy.progress * 100)} %`}
                      {m.status === 'unsupported' && m.error}
                    </span>
                  </span>
                  {m.status === 'ready' && <Plus className="media-item__add" size={20} />}
                </button>
                {m.status === 'ready' && m.kind !== 'audio' && (
                  <button
                    className="media-item__layer"
                    title="Agregar como capa, encima del video principal"
                    onClick={() => {
                      const now = usePlaybackStore.getState().currentTime;
                      if (m.kind === 'image') {
                        useProjectStore.getState().addImageOverlay(m.id, now);
                        return;
                      }
                      useProjectStore.getState().addVideoOverlay(m.id, now);
                      ensureProxy(m.id, true);
                    }}
                  >
                    <Layers size={18} />
                    <span>Capa</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
