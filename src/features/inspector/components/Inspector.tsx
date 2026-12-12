// SPDX-License-Identifier: GPL-3.0-or-later
import { AudioControls, extractAudio } from '@/features/audio-track';
import { FilterControl, SpeedControl, TransitionControl } from '@/features/effects';
import { Copy, MousePointerClick, Scissors, Trash2, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/shared/ui';
import { formatTime } from '@/shared/lib/time';
import { MAX_VOLUME, findSplitTarget, layoutClips, overlayLabel, useProjectStore } from '@/features/project';
import { OverlayForm } from '@/features/overlays';
import { usePlaybackStore } from '@/features/preview';

interface InspectorProps {
  /** Cambia cuando hay que enfocar el texto de la capa (texto recién creado o doble clic). */
  focusKey?: number;
}

/** Panel de propiedades (escritorio): la capa o el clip seleccionado o, si no hay, el proyecto. */
export function Inspector({ focusKey = 0 }: InspectorProps) {
  const selectedId = useProjectStore((s) => s.selectedClipId);
  const selectedOverlayId = useProjectStore((s) => s.selectedOverlayId);
  const selectedAudioId = useProjectStore((s) => s.selectedAudioId);
  return (
    <div className="inspector">
      <h2 className="panel-title">Propiedades</h2>
      {selectedAudioId ? (
        <AudioProperties audioId={selectedAudioId} />
      ) : selectedOverlayId ? (
        <OverlayProperties key={`${selectedOverlayId}-${focusKey}`} overlayId={selectedOverlayId} autoFocus={focusKey > 0} />
      ) : selectedId ? (
        <ClipProperties clipId={selectedId} />
      ) : (
        <ProjectProperties />
      )}
    </div>
  );
}

function OverlayProperties({ overlayId, autoFocus }: { overlayId: string; autoFocus: boolean }) {
  const overlay = useProjectStore((s) => s.overlays.find((o) => o.id === overlayId));
  const { duplicateOverlay, deleteOverlay } = useProjectStore.getState();
  if (!overlay) return null;
  return (
    <div className="inspector__body">
      <p className="inspector__name">
        {overlay.kind === 'text' ? 'Texto' : 'Imagen'} · <span className="muted">{overlayLabel(overlay)}</span>
      </p>
      <div className="inspector__actions">
        <Button onClick={() => duplicateOverlay(overlayId)} title="Ctrl+D">
          <Copy size={16} /> Duplicar
        </Button>
        <Button className="btn--danger" onClick={() => deleteOverlay(overlayId)} title="Supr">
          <Trash2 size={16} /> Eliminar
        </Button>
      </div>
      <OverlayForm overlayId={overlayId} autoFocus={autoFocus} />
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="prop-row">
      <span className="muted">{label}</span>
      <span>{value}</span>
    </div>
  );
}

function ProjectProperties() {
  const clips = useProjectStore((s) => s.clips);
  const media = useProjectStore((s) => s.media);
  const placed = layoutClips(clips);
  const duration = placed.at(-1)?.end ?? 0;

  return (
    <div className="inspector__body">
      <h3 className="inspector__section">Proyecto</h3>
      <Row label="Duración" value={formatTime(duration)} />
      <Row label="Clips" value={String(clips.length)} />
      <Row label="Capas" value={String(useProjectStore.getState().overlays.length)} />
      <Row label="Medios" value={String(media.length)} />
      <Row label="Lienzo" value="1280 × 720 · 16:9" />
      <p className="inspector__hint">
        <MousePointerClick size={16} /> Selecciona un clip en la línea de tiempo para ver y cambiar sus propiedades.
      </p>
    </div>
  );
}

function ClipProperties({ clipId }: { clipId: string }) {
  const clips = useProjectStore((s) => s.clips);
  const clip = clips.find((c) => c.id === clipId);
  const media = useProjectStore((s) => s.media.find((m) => m.id === clip?.mediaId));
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const { splitAt, deleteClip, duplicateClip, beginEdit, setClipVolumeLive } = useProjectStore.getState();
  if (!clip) return null;

  const placed = layoutClips(clips).find((c) => c.id === clipId)!;
  const canSplit = !!findSplitTarget(layoutClips(clips), clipId, currentTime);
  const setVolume = (v: number) => {
    beginEdit();
    setClipVolumeLive(clipId, v);
  };

  return (
    <div className="inspector__body">
      {media?.thumbnail && <img className="inspector__thumb" src={media.thumbnail} alt="" />}
      <p className="inspector__name" title={media?.name}>
        {media?.name}
      </p>

      <div className="inspector__actions">
        <Button disabled={!canSplit} onClick={() => splitAt(currentTime)} title="Ctrl+B">
          <Scissors size={16} /> Dividir
        </Button>
        <Button onClick={() => duplicateClip(clipId)} title="Ctrl+D">
          <Copy size={16} /> Duplicar
        </Button>
        <Button className="btn--danger" onClick={() => deleteClip(clipId)} title="Supr">
          <Trash2 size={16} /> Eliminar
        </Button>
      </div>

      <h3 className="inspector__section">Tiempo</h3>
      <Row label="Duración" value={`${(placed.end - placed.start).toFixed(2)} s`} />
      <Row label="En la línea de tiempo" value={`${formatTime(placed.start)} → ${formatTime(placed.end)}`} />
      <Row label="Del archivo original" value={`${formatTime(clip.in)} → ${formatTime(clip.out)}`} />
      {media?.info && <Row label="Resolución original" value={`${media.info.width} × ${media.info.height}`} />}

      <h3 className="inspector__section">Transición de entrada</h3>
      <TransitionControl clipId={clipId} />

      <h3 className="inspector__section">Velocidad</h3>
      <SpeedControl clipId={clipId} />

      <h3 className="inspector__section">Filtro</h3>
      <FilterControl clipId={clipId} />

      <h3 className="inspector__section">Audio</h3>
      {media?.info?.hasAudio ? (
        <>
          <div className="inspector__volume">
            <button
              className="inspector__mute"
              aria-label={clip.volume === 0 ? 'Activar sonido' : 'Silenciar'}
              title={clip.volume === 0 ? 'Activar sonido' : 'Silenciar'}
              onClick={() => setVolume(clip.volume === 0 ? 1 : 0)}
            >
              {clip.volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
            <input
              type="range"
              aria-label="Volumen"
              min={0}
              max={MAX_VOLUME}
              step={0.05}
              value={clip.volume}
              onPointerDown={beginEdit}
              onChange={(e) => setClipVolumeLive(clipId, Number(e.target.value))}
            />
            <span className="inspector__volume-value">{Math.round(clip.volume * 100)}%</span>
          </div>
          {clip.volume !== 1 && (
            <button className="link-btn" onClick={() => setVolume(1)}>
              Volver al volumen original
            </button>
          )}
          <button className="chip" onClick={() => void extractAudio(clipId)}>
            Extraer audio a la pista de audio
          </button>
        </>
      ) : (
        <p className="muted">Este clip no tiene audio.</p>
      )}

    </div>
  );
}

function AudioProperties({ audioId }: { audioId: string }) {
  const a = useProjectStore((s) => s.audioClips.find((x) => x.id === audioId));
  const name = useProjectStore((s) => s.media.find((m) => m.id === a?.mediaId)?.name);
  const currentTime = usePlaybackStore((s) => s.currentTime);
  if (!a) return null;
  const { splitAudioAt, duplicateAudio, deleteAudio } = useProjectStore.getState();
  return (
    <div className="inspector__body">
      <h3 className="inspector__section">Audio</h3>
      <Row label="Archivo" value={name ?? '—'} />
      <Row label="Empieza" value={`${a.start.toFixed(2)} s`} />
      <Row label="Duración" value={`${(a.out - a.in).toFixed(2)} s`} />
      <h3 className="inspector__section">Volumen y fundidos</h3>
      <AudioControls audioId={audioId} />
      <div className="inspector__actions">
        <button className="chip" onClick={() => splitAudioAt(audioId, currentTime)}>
          Dividir en el cursor
        </button>
        <button className="chip" onClick={() => duplicateAudio(audioId)}>
          Duplicar
        </button>
        <button className="chip" onClick={() => deleteAudio(audioId)}>
          Eliminar
        </button>
      </div>
    </div>
  );
}
