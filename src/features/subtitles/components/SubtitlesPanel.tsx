// SPDX-License-Identifier: GPL-3.0-or-later
import { Captions } from 'lucide-react';
import { Button } from '@/shared/ui';
import { useProjectStore } from '@/features/project';
import { LANGUAGES, useSubtitlesStore } from '../store';

const MODELS = [
  { id: 'base', label: 'Preciso', note: 'descarga de unos 80 MB la primera vez; en celulares puede no caber en la memoria' },
  { id: 'tiny', label: 'Rápido', note: 'descarga de unos 40 MB; se equivoca más' },
] as const;

/** Subtítulos automáticos: reconoce la voz del video y crea un texto por frase. */
export function SubtitlesPanel() {
  const st = useSubtitlesStore();
  const existing = useProjectStore((s) => s.overlays.filter((o) => o.kind === 'text' && o.subtitle).length);
  const busy = st.status === 'audio' || st.status === 'download' || st.status === 'loading' || st.status === 'transcribing';

  const statusText: Record<string, string> = {
    audio: 'Preparando el audio…',
    download: `Descargando el modelo de voz… ${Math.round(st.progress * 100)} %`,
    loading: 'Cargando el modelo…',
    transcribing: `Escuchando el video… ${Math.round(st.progress * 100)} %`,
  };

  return (
    <div className="subtitles">
      <p className="muted subtitles__intro">
        Reconoce lo que se dice en el video y crea los subtítulos como textos que puedes editar. Todo ocurre en
        tu equipo: el audio no se sube a ningún servidor.
      </p>

      <h3 className="sheet__section">Idioma</h3>
      <div className="chips">
        {LANGUAGES.map((l) => (
          <button
            key={l.id}
            className={`chip${st.language === l.id ? ' is-active' : ''}`}
            disabled={busy}
            onClick={() => st.setLanguage(l.id)}
          >
            {l.label}
          </button>
        ))}
      </div>

      <h3 className="sheet__section">Calidad</h3>
      <div className="chips">
        {MODELS.map((m) => (
          <button
            key={m.id}
            className={`chip${st.model === m.id ? ' is-active' : ''}`}
            disabled={busy}
            onClick={() => st.setModel(m.id)}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p className="muted subtitles__note">{MODELS.find((m) => m.id === st.model)?.note}</p>

      {busy ? (
        <div className="subtitles__progress">
          <p>{statusText[st.status]}</p>
          <div className="progress-bar">
            <div className="progress-bar__fill" style={{ width: `${Math.round(st.progress * 100)}%` }} />
          </div>
          {st.status === 'transcribing' && st.device === 'wasm' && (
            <p className="muted subtitles__note">Puede tardar más o menos lo que dura el video.</p>
          )}
          <Button variant="ghost" onClick={st.cancel}>
            Cancelar
          </Button>
        </div>
      ) : (
        <>
          {st.status === 'done' && <p className="subtitles__ok">Listo: se agregaron {st.count} subtítulos.</p>}
          {st.status === 'error' && <p className="subtitles__error">{st.error}</p>}
          <Button variant="primary" onClick={() => void st.generate()}>
            <Captions size={18} /> {existing ? 'Volver a generar' : 'Generar subtítulos'}
          </Button>
          {existing > 0 && (
            <Button variant="ghost" onClick={() => useProjectStore.getState().setSubtitles([])}>
              Quitar los {existing} subtítulos
            </Button>
          )}
        </>
      )}
    </div>
  );
}
