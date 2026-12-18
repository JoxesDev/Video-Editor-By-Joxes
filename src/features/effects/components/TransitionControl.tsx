// SPDX-License-Identifier: GPL-3.0-or-later
import { useState } from 'react';
import { ArrowLeftRight, ChevronRight, CopyCheck, Play } from 'lucide-react';
import { MAX_TRANSITION, MIN_TRANSITION, transitionDef } from '@/engine';
import { layoutClips, useProjectStore } from '@/features/project';
import { TransitionDirection, TransitionPicker, applyTransitionToAll, previewTransition } from './TransitionPicker';

/** Transición desde el clip anterior hacia este clip: la elegida, su duración y la galería. */
export function TransitionControl({ clipId }: { clipId: string }) {
  const clips = useProjectStore((s) => s.clips);
  // Sin transición todavía, se abre directo la galería (como al tocar la unión de dos clips).
  const [open, setOpen] = useState(() => {
    const i = clips.findIndex((c) => c.id === clipId);
    return i > 0 && !clips[i].transition;
  });
  const { beginEdit, updateClipLive } = useProjectStore.getState();
  const index = clips.findIndex((c) => c.id === clipId);
  const clip = clips[index];
  if (!clip) return null;
  if (index === 0) return <p className="muted transition-control__note">El primer clip no tiene transición de entrada.</p>;

  const tr = clip.transition;
  const placed = layoutClips(clips)[index];

  return (
    <div className="transition-control">
      <button className="filter-current" onClick={() => setOpen(true)}>
        <ArrowLeftRight size={20} />
        <span className="filter-current__text">
          <span className="filter-current__label">Transición</span>
          <span className="filter-current__name">{tr ? (transitionDef(tr.type)?.label ?? tr.type) : 'Ninguna'}</span>
        </span>
        <span className="filter-current__action">
          Ver transiciones <ChevronRight size={16} />
        </span>
      </button>
      <TransitionDirection clipId={clipId} />
      {tr && (
        <div className="filter-control__grid">
          <label className="filter-control__row">
            <span>Duración</span>
            <input
              type="range"
              min={MIN_TRANSITION}
              max={MAX_TRANSITION}
              step={0.1}
              value={tr.duration}
              onPointerDown={beginEdit}
              onChange={(e) => updateClipLive(clipId, { transition: { ...tr, duration: Number(e.target.value) } })}
            />
            <span className="filter-control__value">{tr.duration.toFixed(1)}s</span>
          </label>
        </div>
      )}
      {tr && placed.transitionDuration + 0.05 < tr.duration && (
        <p className="muted transition-control__note">
          Se acorta a {placed.transitionDuration.toFixed(1)} s: no puede durar más que la mitad de un clip.
        </p>
      )}
      {tr && (
        <div className="chips">
          <button className="chip overlay-form__play" onClick={() => previewTransition(clipId)}>
            <Play size={14} /> Ver en el video
          </button>
          {clips.length > 2 && (
            <button className="chip overlay-form__play" onClick={() => applyTransitionToAll(tr.type, tr.duration)}>
              <CopyCheck size={14} /> Aplicar a todos
            </button>
          )}
          <button
            className="chip"
            onClick={() => {
              beginEdit();
              updateClipLive(clipId, { transition: undefined });
            }}
          >
            Quitar
          </button>
        </div>
      )}
      {open && <TransitionPicker clipId={clipId} onClose={() => setOpen(false)} />}
    </div>
  );
}
