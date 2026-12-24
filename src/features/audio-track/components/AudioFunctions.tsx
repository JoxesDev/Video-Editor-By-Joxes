// SPDX-License-Identifier: GPL-3.0-or-later
// Funciones de un clip de la pista de audio en lista (igual que los clips y las capas): cada fila
// muestra su valor actual y abre su ajuste.
import type { ReactNode } from 'react';
import { AudioWaveform, ChevronRight, Gauge, MicVocal, Play, SlidersVertical, Volume2, VolumeX } from 'lucide-react';
import { EQ_BANDS, EQ_PRESETS, EQ_RANGE, MAX_PITCH, VOICES, eqPreset, voiceDef, type VoiceId } from '@/engine';
import { MAX_SPEED, MIN_SPEED, SPEED_OPTIONS, audioDuration, audioEnd, useProjectStore, type AudioClip } from '@/features/project';
import { isPlayingSegment, playSegment, usePlaybackStore } from '@/features/preview';
import { Slider, Toggle } from '@/features/overlays/components/controls';
import { AudioControls } from './AudioControls';

export type AudioSectionId = 'volume' | 'speed' | 'pitch' | 'eq' | 'voice';

const LABELS: Record<AudioSectionId, string> = {
  volume: 'Volumen y fundidos',
  speed: 'Velocidad',
  pitch: 'Tono',
  eq: 'Ecualizador',
  voice: 'Efectos de voz',
};

export const audioSectionLabel = (id: AudioSectionId): string => LABELS[id];

const signed = (v: number) => (v > 0 ? `+${v}` : `${v}`.replace('-', '−'));

function items(a: AudioClip): { id: AudioSectionId; label: string; icon: ReactNode; summary: string }[] {
  return [
    {
      id: 'volume',
      label: 'Volumen',
      icon: a.volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />,
      summary: a.volume === 0 ? 'Silencio' : `${Math.round(a.volume * 100)}%`,
    },
    { id: 'speed', label: 'Velocidad', icon: <Gauge size={18} />, summary: `${a.speed ?? 1}x` },
    { id: 'pitch', label: 'Tono', icon: <AudioWaveform size={18} />, summary: a.pitch ? signed(a.pitch) : 'Original' },
    { id: 'eq', label: 'Ecualizador', icon: <SlidersVertical size={18} />, summary: eqPreset(a.eq)?.label ?? 'Ajustado' },
    { id: 'voice', label: 'Efectos de voz', icon: <MicVocal size={18} />, summary: voiceDef(a.voice?.id)?.label ?? 'No' },
  ];
}

export function AudioFunctionList({
  audioId,
  onOpen,
  compact,
}: {
  audioId: string;
  onOpen: (id: AudioSectionId) => void;
  compact?: boolean;
}) {
  const a = useProjectStore((s) => s.audioClips.find((x) => x.id === audioId));
  if (!a) return null;
  return (
    <ul className={`prop-list ${compact ? 'prop-list--compact' : ''}`}>
      {items(a).map((i) => (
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

/** Cuánto suena la muestra al elegir un ajuste. */
const SAMPLE_SECONDS = 4;

/** Hace sonar el audio desde el cursor (o desde su inicio, si el cursor está fuera). */
function listen(audioId: string): void {
  const a = useProjectStore.getState().audioClips.find((x) => x.id === audioId);
  const { currentTime, playing } = usePlaybackStore.getState();
  // Con el video reproduciéndose, el cambio ya se escucha.
  if (!a || (playing && !isPlayingSegment())) return;
  const inside = currentTime >= a.start && currentTime < audioEnd(a) - 0.5;
  const from = inside ? currentTime : a.start;
  playSegment(from, Math.min(audioEnd(a), from + SAMPLE_SECONDS), from);
}

const ListenButton = ({ audioId }: { audioId: string }) => (
  <button className="chip overlay-form__play" onClick={() => listen(audioId)}>
    <Play size={14} /> Escuchar
  </button>
);

/** El ajuste de una función del audio. */
export function AudioSectionBody({ audioId, section }: { audioId: string; section: AudioSectionId }) {
  const a = useProjectStore((s) => s.audioClips.find((x) => x.id === audioId));
  if (!a) return null;
  switch (section) {
    case 'volume':
      return <AudioControls audioId={audioId} />;
    case 'speed':
      return <SpeedSection a={a} />;
    case 'pitch':
      return <PitchSection a={a} />;
    case 'eq':
      return <EqSection a={a} />;
    case 'voice':
      return <VoiceSection a={a} />;
  }
}

const live = (a: AudioClip, patch: Partial<AudioClip>) => useProjectStore.getState().updateAudioLive(a.id, patch);
/** Un toque: un paso de deshacer. */
const pick = (a: AudioClip, patch: Partial<AudioClip>) => {
  useProjectStore.getState().beginEdit();
  live(a, patch);
};

function SpeedSection({ a }: { a: AudioClip }) {
  const speed = a.speed ?? 1;
  return (
    <div className="overlay-form speed-control">
      <div className="chips">
        {SPEED_OPTIONS.map((v) => (
          <button key={v} className={`chip${v === speed ? ' is-active' : ''}`} onClick={() => v !== speed && pick(a, { speed: v })}>
            {v}x
          </button>
        ))}
      </div>
      <Slider
        label="Exacta"
        value={speed}
        min={MIN_SPEED}
        max={MAX_SPEED}
        step={0.05}
        format={(v) => `${+v.toFixed(2)}x`}
        onChange={(v) => live(a, { speed: +v.toFixed(2) })}
      />
      <Toggle label="Conservar el tono" checked={a.keepPitch !== false} onChange={(v) => pick(a, { keepPitch: v ? undefined : false })} />
      <p className="muted speed-control__note">Dura {audioDuration(a).toFixed(1)} s en la línea de tiempo.</p>
      <ListenButton audioId={a.id} />
    </div>
  );
}

function PitchSection({ a }: { a: AudioClip }) {
  const pitch = a.pitch ?? 0;
  return (
    <div className="overlay-form">
      <Slider label="Tono" value={pitch} min={-MAX_PITCH} max={MAX_PITCH} step={1} format={signed} onChange={(v) => live(a, { pitch: v })} />
      <p className="muted speed-control__note">En semitonos: 12 es una octava. La duración no cambia.</p>
      <div className="chips">
        <button className="chip" disabled={pitch === 0} onClick={() => pick(a, { pitch: undefined })}>
          Original
        </button>
        <ListenButton audioId={a.id} />
      </div>
    </div>
  );
}

function EqSection({ a }: { a: AudioClip }) {
  const gains = EQ_BANDS.map((_, i) => a.eq?.[i] ?? 0);
  const current = eqPreset(a.eq)?.id;
  return (
    <div className="overlay-form">
      <div className="chips">
        {EQ_PRESETS.map((p) => (
          <button
            key={p.id}
            className={`chip${p.id === current ? ' is-active' : ''}`}
            onClick={() => {
              pick(a, { eq: p.id === 'flat' ? undefined : [...p.gains] });
              listen(a.id);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>
      {EQ_BANDS.map((b, i) => (
        <Slider
          key={b.freq}
          label={b.label}
          value={gains[i]}
          min={-EQ_RANGE}
          max={EQ_RANGE}
          step={1}
          format={(v) => `${signed(v)} dB`}
          onChange={(v) => live(a, { eq: gains.map((g, k) => (k === i ? v : g)) })}
        />
      ))}
      <ListenButton audioId={a.id} />
    </div>
  );
}

function VoiceSection({ a }: { a: AudioClip }) {
  const choose = (id: VoiceId | null) => {
    pick(a, { voice: id ? { id, amount: voiceDef(id)!.amount } : undefined });
    listen(a.id);
  };
  const { voice } = a;
  return (
    <div className="overlay-form">
      {voice && (
        <Slider
          label="Intensidad"
          value={voice.amount}
          min={0.1}
          max={1}
          step={0.05}
          onChange={(amount) => live(a, { voice: { ...voice, amount } })}
        />
      )}
      <div className="option-grid voice-grid">
        <button className={`chip${voice ? '' : ' is-active'}`} onClick={() => choose(null)}>
          Ninguno
        </button>
        {VOICES.map((v) => (
          <button key={v.id} className={`chip${v.id === voice?.id ? ' is-active' : ''}`} onClick={() => choose(v.id)}>
            {v.label}
          </button>
        ))}
      </div>
      <ListenButton audioId={a.id} />
    </div>
  );
}
