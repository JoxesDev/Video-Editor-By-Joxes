// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect } from 'react';
import { Download, Share } from 'lucide-react';
import { Button } from '@/shared/ui';
import { formatTime } from '@/shared/lib/time';
import { canvasSize, projectDuration, useProjectStore } from '@/features/project';
import { FPS_OPTIONS, RESOLUTIONS, suggestExport, useExportStore, type Resolution } from '../store';

const formatSize = (bytes: number) =>
  bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;

/** Contenido de la hoja Exportar: opciones, progreso y resultado. */
export function ExportPanel() {
  const state = useExportStore();
  const duration = useProjectStore((s) => projectDuration(s.clips, s.overlays, s.audioClips));
  const clips = useProjectStore((s) => s.clips);
  const media = useProjectStore((s) => s.media);
  const sources = media.filter((m) => m.info && clips.some((c) => c.mediaId === m.id)).map((m) => m.info!);
  const aspect = useProjectStore((s) => s.aspect);
  const fit = useProjectStore((s) => s.fit);
  const suggestion = suggestExport(sources, aspect, fit);
  const size = canvasSize(aspect, RESOLUTIONS[state.resolution]);
  const applySuggestion = state.applySuggestion;
  const suggestedResolution = suggestion.resolution;
  const suggestedFps = suggestion.fps;

  // Al abrir, se proponen la resolución y los fps de los videos (salvo que se hayan elegido a mano).
  useEffect(() => {
    applySuggestion({ resolution: suggestedResolution, fps: suggestedFps });
  }, [applySuggestion, suggestedResolution, suggestedFps]);

  // Solo se avisa si se eligió más de lo que conviene (no si ya es la opción más baja).
  const moreFps = sources.length > 0 && state.fps > suggestion.fps;
  const moreRes =
    sources.length > 0 && RESOLUTIONS[state.resolution] > RESOLUTIONS[suggestion.resolution];

  if (state.status === 'exporting') return <Progress />;
  if (state.status === 'done' && state.result) return <Done />;

  return (
    <div className="export">
      <p className="muted">Duración del video: {formatTime(duration)}</p>

      <h3 className="sheet__section">Resolución</h3>
      <div className="segmented">
        {(Object.keys(RESOLUTIONS) as Resolution[]).map((r) => (
          <button
            key={r}
            className={state.resolution === r ? 'is-active' : ''}
            onClick={() => state.setResolution(r)}
          >
            {r}
          </button>
        ))}
      </div>

      <p className="muted export__note">
        Formato {aspect} · {size.width} × {size.height}
      </p>

      <h3 className="sheet__section">Cuadros por segundo</h3>
      <div className="segmented">
        {FPS_OPTIONS.map((fps) => (
          <button key={fps} className={state.fps === fps ? 'is-active' : ''} onClick={() => state.setFps(fps)}>
            {fps}
          </button>
        ))}
      </div>

      {(moreFps || moreRes) && (
        <p className="export__hint">
          Tus videos son de {moreFps ? `${Math.round(suggestion.sourceFps)} fps` : ''}
          {moreFps && moreRes ? ' y ' : ''}
          {moreRes ? `${Math.round(suggestion.sourceHeight)}p` : ''}: exportar a más no mejora la calidad y tarda
          más.
        </p>
      )}

      {!moreFps && state.fps >= 50 && (
        <p className="export__hint">
          A {state.fps} fps se procesa el doble de cuadros: tarda casi el doble que a 30 fps.
        </p>
      )}

      {state.status === 'error' && <p className="export__error">No se pudo exportar: {state.error}</p>}

      <Button variant="primary" className="export__go" disabled={duration <= 0} onClick={() => void state.start()}>
        Exportar video
      </Button>
      <p className="muted export__note">
        Se procesa en tu teléfono, sin subir nada. Incluye el audio de los clips con su volumen.
      </p>
    </div>
  );
}

function Progress() {
  const progress = useExportStore((s) => s.progress);
  const startedAt = useExportStore((s) => s.startedAt);
  const cancel = useExportStore((s) => s.cancel);
  const elapsed = (performance.now() - startedAt) / 1000;
  const remaining = progress > 0.02 ? (elapsed / progress) * (1 - progress) : null;

  return (
    <div className="export export--progress">
      <div className="export__percent">{Math.floor(progress * 100)}%</div>
      <div className="progress-bar">
        <div className="progress-bar__fill" style={{ width: `${progress * 100}%` }} />
      </div>
      <p className="muted">
        {remaining !== null ? `Quedan unos ${Math.ceil(remaining)} s` : 'Preparando…'} · Mantén la app abierta
      </p>
      <Button onClick={cancel}>Cancelar</Button>
    </div>
  );
}

function Done() {
  const result = useExportStore((s) => s.result)!;
  const reset = useExportStore((s) => s.reset);
  const canShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [result.file] });

  const share = async () => {
    try {
      await navigator.share({ files: [result.file], title: result.file.name });
    } catch {
      // El usuario cerró el menú de compartir.
    }
  };

  return (
    <div className="export">
      <video className="export__video" src={result.url} controls playsInline />
      <p className="muted">
        {result.file.name} · {formatSize(result.file.size)} · {result.codec.toUpperCase()}
        {result.audioCodec ? ` + ${result.audioCodec.toUpperCase()}` : ' · sin audio'} · listo en{' '}
        {result.seconds.toFixed(1)} s
      </p>
      {result.audioSkipped && (
        <p className="export__error">
          Este navegador no pudo codificar el audio, así que el video salió sin sonido.
        </p>
      )}
      <div className="export__actions">
        {canShare && (
          <Button variant="primary" onClick={() => void share()}>
            <Share size={16} /> Guardar o compartir
          </Button>
        )}
        <a
          className={`btn ${canShare ? '' : 'btn--primary'}`}
          href={result.url}
          download={result.file.name}
        >
          <Download size={16} /> Descargar
        </a>
      </div>
      <Button onClick={reset}>Exportar otra vez</Button>
      <p className="muted export__note">
        Guárdalo o descárgalo antes de cerrar: al cerrar, el video se borra de la memoria del editor.
      </p>
    </div>
  );
}
