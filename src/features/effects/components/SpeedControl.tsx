// SPDX-License-Identifier: GPL-3.0-or-later
import { SPEED_OPTIONS, useProjectStore } from '@/features/project';
import { Toggle } from '@/features/overlays/components/controls';

interface SpeedPickerProps {
  speed: number;
  keepPitch: boolean;
  onPick: (speed: number) => void;
  onKeepPitch: (keep: boolean) => void;
}

/** Botones de velocidad de 0.25x a 4x y si se conserva el tono (clips y capas de video). */
export function SpeedPicker({ speed, keepPitch, onPick, onKeepPitch }: SpeedPickerProps) {
  return (
    <div className="overlay-form speed-control">
      <div className="chips">
        {SPEED_OPTIONS.map((v) => (
          <button key={v} className={`chip${v === speed ? ' is-active' : ''}`} onClick={() => v !== speed && onPick(v)}>
            {v}x
          </button>
        ))}
      </div>
      <Toggle label="Conservar el tono" checked={keepPitch} onChange={onKeepPitch} />
      <p className="muted speed-control__note">
        {keepPitch
          ? 'Las voces y la música suenan más rápido o más lento, con su tono de siempre.'
          : 'El sonido se vuelve más agudo al acelerar y más grave en cámara lenta.'}
      </p>
    </div>
  );
}

/** Velocidad de un clip del video principal. */
export function SpeedControl({ clipId }: { clipId: string }) {
  const speed = useProjectStore((s) => s.clips.find((c) => c.id === clipId)?.speed ?? 1);
  const keepPitch = useProjectStore((s) => s.clips.find((c) => c.id === clipId)?.keepPitch !== false);
  const { beginEdit, updateClipLive } = useProjectStore.getState();
  return (
    <SpeedPicker
      speed={speed}
      keepPitch={keepPitch}
      onPick={(v) => {
        beginEdit();
        updateClipLive(clipId, { speed: v });
      }}
      onKeepPitch={(v) => {
        beginEdit();
        updateClipLive(clipId, { keepPitch: v ? undefined : false });
      }}
    />
  );
}
