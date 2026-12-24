// SPDX-License-Identifier: GPL-3.0-or-later
import { AudioFunctionList, AudioSectionBody, audioSectionLabel, type AudioSectionId } from '@/features/audio-track';
import { ClipFunctionList, ClipSectionBody, clipSectionLabel, type ClipSectionId } from '@/features/effects';
import { useEffect, useState } from 'react';
import { ChevronLeft, Clapperboard, Copy, Layers, MousePointerClick, Scissors, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui';
import { formatTime } from '@/shared/lib/time';
import { audioDuration, layoutClips, overlayKindLabel, overlayLabel, useProjectStore } from '@/features/project';
import { canGoToMain, clipToLayer, layerToMain } from '@/features/media-library';
import { OverlayForm } from '@/features/overlays';
import { ProjectSettings, useCanSplitAudio, useCanSplitClip, useCanSplitOverlay, nowTime } from '@/features/preview';
import { useToolView } from '@/features/toolbox/store';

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
        <AudioProperties key={selectedAudioId} audioId={selectedAudioId} />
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
  const canSplit = useCanSplitOverlay(overlayId);
  const { duplicateOverlay, deleteOverlay, splitOverlayAt } = useProjectStore.getState();
  if (!overlay) return null;
  return (
    <div className="inspector__body">
      <p className="inspector__name">
        {overlayKindLabel(overlay)} · <span className="muted">{overlayLabel(overlay)}</span>
      </p>
      <div className="inspector__actions">
        <Button disabled={!canSplit} onClick={() => splitOverlayAt(overlayId, nowTime())} title="Ctrl+B">
          <Scissors size={16} /> Dividir
        </Button>
        <Button onClick={() => duplicateOverlay(overlayId)} title="Ctrl+D">
          <Copy size={16} /> Duplicar
        </Button>
        <Button className="btn--danger" onClick={() => deleteOverlay(overlayId)} title="Supr">
          <Trash2 size={16} /> Eliminar
        </Button>
        {canGoToMain(overlay) && (
          <Button onClick={() => layerToMain(overlayId)}>
            <Clapperboard size={16} /> Pasar al video principal
          </Button>
        )}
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
      <ProjectSettings />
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
  const canSplit = useCanSplitClip(clipId);
  const { splitAt, deleteClip, duplicateClip } = useProjectStore.getState();
  const [section, setSection] = useState<ClipSectionId | null>(null);
  // Otro clip: se vuelve a la lista.
  useEffect(() => setSection(null), [clipId]);
  // Clic en la unión de dos clips (línea de tiempo): se abre directo su transición.
  const tool = useToolView();
  useEffect(() => {
    if (tool.view === 'transition' && tool.clipId === clipId) {
      setSection('transition');
      tool.open('main', null);
    }
  }, [tool, clipId]);
  if (!clip) return null;

  if (section) {
    return (
      <div className="inspector__body overlay-form">
        <button className="overlay-form__back" onClick={() => setSection(null)}>
          <ChevronLeft size={18} />
          <span>{clipSectionLabel(section)}</span>
        </button>
        <ClipSectionBody clipId={clipId} section={section} />
      </div>
    );
  }

  const placed = layoutClips(clips).find((c) => c.id === clipId)!;

  return (
    <div className="inspector__body">
      {media?.thumbnail && <img className="inspector__thumb" src={media.thumbnail} alt="" />}
      <p className="inspector__name" title={media?.name}>
        {media?.name}
      </p>

      <div className="inspector__actions">
        <Button disabled={!canSplit} onClick={() => splitAt(nowTime())} title="Ctrl+B">
          <Scissors size={16} /> Dividir
        </Button>
        <Button onClick={() => duplicateClip(clipId)} title="Ctrl+D">
          <Copy size={16} /> Duplicar
        </Button>
        <Button className="btn--danger" onClick={() => deleteClip(clipId)} title="Supr">
          <Trash2 size={16} /> Eliminar
        </Button>
        <Button onClick={() => clipToLayer(clipId)}>
          <Layers size={16} /> Pasar a capa
        </Button>
      </div>

      <h3 className="inspector__section">Tiempo</h3>
      <Row label="Duración" value={`${(placed.end - placed.start).toFixed(2)} s`} />
      <Row label="En la línea de tiempo" value={`${formatTime(placed.start)} → ${formatTime(placed.end)}`} />
      {!clip.still && <Row label="Del archivo original" value={`${formatTime(clip.in)} → ${formatTime(clip.out)}`} />}
      {media?.info && <Row label="Resolución original" value={`${media.info.width} × ${media.info.height}`} />}

      <h3 className="inspector__section">Funciones</h3>
      <ClipFunctionList clipId={clipId} onOpen={setSection} />
    </div>
  );
}

function AudioProperties({ audioId }: { audioId: string }) {
  const a = useProjectStore((s) => s.audioClips.find((x) => x.id === audioId));
  const name = useProjectStore((s) => s.media.find((m) => m.id === a?.mediaId)?.name);
  const canSplit = useCanSplitAudio(audioId);
  const [section, setSection] = useState<AudioSectionId | null>(null);
  if (!a) return null;
  const { splitAudioAt, duplicateAudio, deleteAudio } = useProjectStore.getState();
  if (section) {
    return (
      <div className="inspector__body overlay-form">
        <button className="overlay-form__back" onClick={() => setSection(null)}>
          <ChevronLeft size={18} />
          <span>{audioSectionLabel(section)}</span>
        </button>
        <AudioSectionBody audioId={audioId} section={section} />
      </div>
    );
  }
  return (
    <div className="inspector__body">
      <h3 className="inspector__section">Audio</h3>
      <Row label="Archivo" value={name ?? '—'} />
      <Row label="Empieza" value={`${a.start.toFixed(2)} s`} />
      <Row label="Duración" value={`${audioDuration(a).toFixed(2)} s`} />
      <div className="inspector__actions">
        <Button disabled={!canSplit} onClick={() => splitAudioAt(audioId, nowTime())} title="Ctrl+B">
          <Scissors size={16} /> Dividir
        </Button>
        <Button onClick={() => duplicateAudio(audioId)} title="Ctrl+D">
          <Copy size={16} /> Duplicar
        </Button>
        <Button className="btn--danger" onClick={() => deleteAudio(audioId)} title="Supr">
          <Trash2 size={16} /> Eliminar
        </Button>
      </div>
      <h3 className="inspector__section">Funciones</h3>
      <AudioFunctionList audioId={audioId} onOpen={setSection} />
    </div>
  );
}
