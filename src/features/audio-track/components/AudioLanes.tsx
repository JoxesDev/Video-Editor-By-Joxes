// SPDX-License-Identifier: GPL-3.0-or-later
import { memo, useEffect, useRef } from 'react';
import { Music } from 'lucide-react';
import { WAVEFORM_RATE, voiceDef } from '@/engine';
import { MIN_AUDIO, audioDuration, audioLanes, ensureWaveform, useProjectStore, type AudioClip } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';

export const AUDIO_LANE_HEIGHT = 30;
const GAP = 3;

interface AudioLanesProps {
  pxPerSecond: number;
  /** Clip de audio que se está arrastrando (gesto de la línea de tiempo). */
  drag: { type: string; id: string; offset: number } | null;
  /** Alto de cada fila (el celular lo ajusta a las filas que haya). */
  laneHeight?: number;
}

/** Pista de audio bajo el video: música y efectos, con su forma de onda. */
export const AudioLanes = memo(function AudioLanes({ pxPerSecond, drag, laneHeight = AUDIO_LANE_HEIGHT }: AudioLanesProps) {
  const clips = useProjectStore((s) => s.audioClips);
  const media = useProjectStore((s) => s.media);
  const selectedId = useProjectStore((s) => s.selectedAudioId);
  const selectAudio = useProjectStore((s) => s.selectAudio);
  const { lane, count } = audioLanes(clips);
  if (count === 0) return null;

  return (
    <div
      className="audio-lanes"
      style={{ height: count * (laneHeight + GAP) }}
      onClick={(e) => e.target === e.currentTarget && selectAudio(null)}
    >
      {clips.map((a) => {
        const m = media.find((x) => x.id === a.mediaId);
        const selected = a.id === selectedId;
        const dragging = drag?.type === 'audio' && drag.id === a.id;
        const width = Math.max(6, audioDuration(a) * pxPerSecond);
        return (
          <div
            key={a.id}
            className={`audio-bar ${selected ? 'is-selected' : ''} ${dragging ? 'is-dragging' : ''} ${a.volume === 0 ? 'is-muted' : ''}`}
            data-drag-type="audio"
            data-drag-id={a.id}
            style={{
              left: a.start * pxPerSecond,
              width,
              top: (lane.get(a.id) ?? 0) * (laneHeight + GAP),
              height: laneHeight,
              transform: dragging ? `translateX(${drag.offset}px)` : undefined,
            }}
            onClick={(e) => {
              e.stopPropagation();
              selectAudio(a.id);
            }}
          >
            <AudioWave clip={a} mediaId={a.mediaId} waveform={m?.waveform} width={width} height={laneHeight} />
            <span className="audio-bar__label">
              <Music size={11} />
              {(a.speed ?? 1) !== 1 && <b>{a.speed}x</b>}
              {a.voice && <b>{voiceDef(a.voice.id)?.label}</b>}
              {m?.name ?? 'Audio'}
            </span>
            {selected && !dragging && (
              <>
                <AudioHandle edge="left" clip={a} pxPerSecond={pxPerSecond} />
                <AudioHandle edge="right" clip={a} pxPerSecond={pxPerSecond} />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
});

/** Forma de onda de la parte del archivo que suena, con los fundidos aplicados. */
function AudioWave({ clip, mediaId, waveform, width, height }: { clip: AudioClip; mediaId: string; waveform?: Float32Array; width: number; height: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => ensureWaveform(mediaId), [mediaId]);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !waveform) return;
    const w = Math.min(4096, Math.max(1, Math.round(width)));
    const h = height;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    const speed = clip.speed ?? 1;
    const dur = (clip.out - clip.in) / speed;
    for (let x = 0; x < w; x++) {
      const t = (x / w) * dur; // tiempo dentro del clip
      const i = Math.floor((clip.in + t * speed) * WAVEFORM_RATE);
      let v = waveform[i] ?? 0;
      if (clip.fadeIn > 0 && t < clip.fadeIn) v *= t / clip.fadeIn;
      if (clip.fadeOut > 0 && dur - t < clip.fadeOut) v *= (dur - t) / clip.fadeOut;
      const bh = Math.max(1, Math.min(1, v * clip.volume) * (h - 4));
      ctx.fillRect(x, (h - bh) / 2, 1, bh);
    }
  }, [waveform, width, height, clip.in, clip.out, clip.speed, clip.fadeIn, clip.fadeOut, clip.volume]);
  return <canvas ref={ref} className="audio-bar__wave" />;
}

/** Manija para recortar el inicio o el final del audio. */
function AudioHandle({ edge, clip, pxPerSecond }: { edge: 'left' | 'right'; clip: AudioClip; pxPerSecond: number }) {
  const { beginEdit, updateAudioLive } = useProjectStore.getState();
  const drag = useRef<{ x: number; a: AudioClip; started: boolean } | null>(null);

  return (
    <div
      className={`overlay-bar__handle overlay-bar__handle--${edge}`}
      aria-label={edge === 'left' ? 'Recortar inicio' : 'Recortar final'}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, a: clip, started: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const delta = (e.clientX - d.x) / pxPerSecond;
        const speed = d.a.speed ?? 1;
        if (!d.started) {
          if (delta === 0) return;
          beginEdit();
          d.started = true;
        }
        if (edge === 'left') {
          // El final queda en su lugar: se mueven juntos el inicio y el punto de entrada.
          const shift = Math.min(audioDuration(d.a) - MIN_AUDIO, Math.max(-d.a.in / speed, -d.a.start, delta));
          updateAudioLive(clip.id, { start: d.a.start + shift, in: d.a.in + shift * speed });
        } else {
          updateAudioLive(clip.id, { out: d.a.out + delta * speed });
        }
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        const started = drag.current?.started;
        drag.current = null;
        if (started) {
          const { player, currentTime } = usePlaybackStore.getState();
          void player?.seek(currentTime);
        }
      }}
      onPointerCancel={() => (drag.current = null)}
    />
  );
}
