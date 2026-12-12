// SPDX-License-Identifier: GPL-3.0-or-later
import { MAX_FADE, MAX_VOLUME, audioDuration, useProjectStore } from '@/features/project';

/** Volumen y fundidos de un clip de la pista de audio. */
export function AudioControls({ audioId }: { audioId: string }) {
  const a = useProjectStore((s) => s.audioClips.find((x) => x.id === audioId));
  const { beginEdit, updateAudioLive } = useProjectStore.getState();
  if (!a) return null;
  const maxFade = Math.min(MAX_FADE, audioDuration(a) / 2);

  const rows = [
    {
      label: 'Volumen',
      value: a.volume,
      min: 0,
      max: MAX_VOLUME,
      step: 0.05,
      shown: `${Math.round(a.volume * 100)}%`,
      set: (v: number) => updateAudioLive(audioId, { volume: v }),
    },
    {
      label: 'Fundido de entrada',
      value: Math.min(a.fadeIn, maxFade),
      min: 0,
      max: maxFade,
      step: 0.1,
      shown: `${a.fadeIn.toFixed(1)}s`,
      set: (v: number) => updateAudioLive(audioId, { fadeIn: v }),
    },
    {
      label: 'Fundido de salida',
      value: Math.min(a.fadeOut, maxFade),
      min: 0,
      max: maxFade,
      step: 0.1,
      shown: `${a.fadeOut.toFixed(1)}s`,
      set: (v: number) => updateAudioLive(audioId, { fadeOut: v }),
    },
  ];

  return (
    <div className="filter-control__grid audio-controls">
      {rows.map((r) => (
        <label key={r.label} className="filter-control__row">
          <span>{r.label}</span>
          <input
            type="range"
            min={r.min}
            max={r.max}
            step={r.step}
            value={r.value}
            onPointerDown={beginEdit}
            onChange={(e) => r.set(Number(e.target.value))}
          />
          <span className="filter-control__value">{r.shown}</span>
        </label>
      ))}
    </div>
  );
}
