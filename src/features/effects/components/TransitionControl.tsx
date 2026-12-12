// SPDX-License-Identifier: GPL-3.0-or-later
import { DEFAULT_TRANSITION, MAX_TRANSITION, MIN_TRANSITION, TRANSITION_TYPES } from '@/engine';
import { layoutClips, useProjectStore } from '@/features/project';

/** Transición desde el clip anterior hacia este clip. */
export function TransitionControl({ clipId }: { clipId: string }) {
  const clips = useProjectStore((s) => s.clips);
  const { beginEdit, updateClipLive } = useProjectStore.getState();
  const index = clips.findIndex((c) => c.id === clipId);
  const clip = clips[index];
  if (!clip) return null;
  if (index === 0) return <p className="muted transition-control__note">El primer clip no tiene transición de entrada.</p>;

  const tr = clip.transition;
  const placed = layoutClips(clips)[index];
  const duration = tr?.duration ?? DEFAULT_TRANSITION;

  return (
    <div className="transition-control">
      <div className="chips">
        <button
          className={`chip${!tr ? ' is-active' : ''}`}
          onClick={() => {
            if (!tr) return;
            beginEdit();
            updateClipLive(clipId, { transition: undefined });
          }}
        >
          Ninguna
        </button>
        {TRANSITION_TYPES.map((t) => (
          <button
            key={t.id}
            className={`chip${tr?.type === t.id ? ' is-active' : ''}`}
            onClick={() => {
              beginEdit();
              updateClipLive(clipId, { transition: { type: t.id, duration } });
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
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
    </div>
  );
}
