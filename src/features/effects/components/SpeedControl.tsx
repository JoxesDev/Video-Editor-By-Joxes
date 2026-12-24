// SPDX-License-Identifier: GPL-3.0-or-later
import { SPEED_OPTIONS, useProjectStore } from '@/features/project';

/** Botones de velocidad de 0.25x a 4x (clips y capas de video). */
export function SpeedPicker({ speed, onPick }: { speed: number; onPick: (speed: number) => void }) {
  return (
    <div className="speed-control">
      <div className="chips">
        {SPEED_OPTIONS.map((v) => (
          <button key={v} className={`chip${v === speed ? ' is-active' : ''}`} onClick={() => v !== speed && onPick(v)}>
            {v}x
          </button>
        ))}
      </div>
      <p className="muted speed-control__note">
        {speed < 1 ? 'Cámara lenta. ' : speed > 1 ? 'Acelerado. ' : ''}
        El audio cambia de tono con la velocidad.
      </p>
    </div>
  );
}

/** Velocidad de un clip del video principal. */
export function SpeedControl({ clipId }: { clipId: string }) {
  const speed = useProjectStore((s) => s.clips.find((c) => c.id === clipId)?.speed ?? 1);
  const { beginEdit, updateClipLive } = useProjectStore.getState();
  return (
    <SpeedPicker
      speed={speed}
      onPick={(v) => {
        beginEdit();
        updateClipLive(clipId, { speed: v });
      }}
    />
  );
}
