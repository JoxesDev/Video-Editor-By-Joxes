// SPDX-License-Identifier: GPL-3.0-or-later
// Funciones de un clip del video principal en lista (igual que los textos): cada fila muestra
// su valor actual y abre su ajuste.
import type { ReactNode } from 'react';
import { ArrowLeftRight, AudioLines, ChevronRight, Gauge, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import { FILTER_ADJUST_KEYS, FILTER_PRESETS, adjustValue, isNeutralFilter, transitionDef } from '@/engine';
import { MAX_VOLUME, useProjectStore, type Clip } from '@/features/project';
import { extractAudio } from '@/features/audio-track';
import { FilterControl } from './FilterControl';
import { SpeedControl } from './SpeedControl';
import { TransitionControl } from './TransitionControl';

export type ClipSectionId = 'volume' | 'speed' | 'filter' | 'transition';

interface ClipItem {
  id: ClipSectionId;
  label: string;
  icon: ReactNode;
  summary: string;
}

function filterSummary(clip: Clip): string {
  const f = clip.filter;
  if (!f || isNeutralFilter(f)) return 'Original';
  const preset = FILTER_PRESETS.find((p) => p.id === f.preset);
  const tuned = FILTER_ADJUST_KEYS.some((k) => adjustValue(f, k) !== 0);
  return preset && preset.id !== 'none' ? `${preset.label}${tuned ? ' +' : ''}` : 'Ajustado';
}

export function clipItems(clip: Clip, isFirst: boolean): ClipItem[] {
  const items: ClipItem[] = [
    {
      id: 'volume',
      label: 'Volumen',
      icon: clip.volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />,
      summary: clip.volume === 0 ? 'Silencio' : `${Math.round(clip.volume * 100)}%`,
    },
    { id: 'speed', label: 'Velocidad', icon: <Gauge size={18} />, summary: `${clip.speed ?? 1}x` },
    { id: 'filter', label: 'Filtros', icon: <SlidersHorizontal size={18} />, summary: filterSummary(clip) },
    {
      id: 'transition',
      label: 'Transición',
      icon: <ArrowLeftRight size={18} />,
      summary: isFirst
        ? '—'
        : clip.transition
          ? (transitionDef(clip.transition.type)?.label ?? 'Sí')
          : 'Ninguna',
    },
  ];
  // Una imagen no suena ni tiene velocidad (su duración se cambia desde los bordes).
  return clip.still ? items.filter((i) => i.id !== 'volume' && i.id !== 'speed') : items;
}

export const clipSectionLabel = (id: ClipSectionId): string =>
  ({ volume: 'Volumen', speed: 'Velocidad', filter: 'Filtros', transition: 'Transición de entrada' })[id];

export function ClipFunctionList({
  clipId,
  onOpen,
  compact,
}: {
  clipId: string;
  onOpen: (id: ClipSectionId) => void;
  compact?: boolean;
}) {
  const clips = useProjectStore((s) => s.clips);
  const index = clips.findIndex((c) => c.id === clipId);
  if (index < 0) return null;
  return (
    <ul className={`prop-list ${compact ? 'prop-list--compact' : ''}`}>
      {clipItems(clips[index], index === 0).map((i) => (
        <li key={i.id}>
          <button className="prop-list__item" onClick={() => onOpen(i.id)}>
            <span className="prop-list__icon">{i.icon}</span>
            <span className="prop-list__label">{i.label}</span>
            <span className="prop-list__value">{i.summary}</span>
            <ChevronRight size={16} className="prop-list__chevron" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/** El ajuste de una función del clip. */
export function ClipSectionBody({ clipId, section }: { clipId: string; section: ClipSectionId }) {
  switch (section) {
    case 'volume':
      return <ClipVolumeControl clipId={clipId} />;
    case 'speed':
      return (
        <div className="overlay-form">
          <SpeedControl clipId={clipId} />
        </div>
      );
    case 'filter':
      return (
        <div className="overlay-form">
          <FilterControl clipId={clipId} />
        </div>
      );
    case 'transition':
      return (
        <div className="overlay-form">
          <TransitionControl clipId={clipId} />
        </div>
      );
  }
}

/** Volumen del audio original del clip: 0–200 %, silenciar, volver a 100 % y extraer el audio. */
function ClipVolumeControl({ clipId }: { clipId: string }) {
  const clip = useProjectStore((s) => s.clips.find((c) => c.id === clipId));
  const hasAudio = useProjectStore((s) => s.media.find((m) => m.id === clip?.mediaId)?.info?.hasAudio ?? false);
  const { beginEdit, setClipVolumeLive } = useProjectStore.getState();
  if (!clip) return null;
  if (!hasAudio) return <p className="muted">Este clip no tiene audio.</p>;
  const set = (v: number) => {
    beginEdit();
    setClipVolumeLive(clipId, v);
  };
  return (
    <div className="overlay-form">
      <label className="overlay-form__slider">
        <span>Volumen</span>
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
        <span className="overlay-form__value">{Math.round(clip.volume * 100)}%</span>
      </label>
      <div className="chips">
        <button className="chip" onClick={() => set(clip.volume === 0 ? 1 : 0)}>
          {clip.volume === 0 ? 'Activar sonido' : 'Silenciar'}
        </button>
        <button className="chip" disabled={clip.volume === 1} onClick={() => set(1)}>
          Original (100%)
        </button>
      </div>
      <button className="chip overlay-form__play" onClick={() => void extractAudio(clipId)}>
        <AudioLines size={14} /> Extraer audio a la pista de audio
      </button>
    </div>
  );
}
