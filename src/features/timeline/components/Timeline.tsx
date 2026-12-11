// SPDX-License-Identifier: GPL-3.0-or-later
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { layoutClips, useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';
import { useTimelineShortcuts } from '../hooks/useTimelineShortcuts';
import { ClipView } from './ClipView';
import { TimeRuler } from './TimeRuler';
import { TimelineToolbar } from './TimelineToolbar';

const DEFAULT_PX_PER_SECOND = 60;

export function Timeline() {
  const clips = useProjectStore((s) => s.clips);
  const media = useProjectStore((s) => s.media);
  const selectedId = useProjectStore((s) => s.selectedClipId);
  const selectClip = useProjectStore((s) => s.selectClip);
  const player = usePlaybackStore((s) => s.player);
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const playing = usePlaybackStore((s) => s.playing);

  const [pxPerSecond, setPxPerSecond] = useState(DEFAULT_PX_PER_SECOND);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  useTimelineShortcuts();

  const placed = useMemo(() => layoutClips(clips), [clips]);
  const duration = placed.at(-1)?.end ?? 0;
  const mediaById = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);

  /** Convierte una posición X de la pantalla en tiempo de la línea de tiempo. */
  const timeFromClientX = useCallback(
    (clientX: number) => {
      const left = innerRef.current?.getBoundingClientRect().left ?? 0;
      return Math.max(0, Math.min(duration, (clientX - left) / pxPerSecond));
    },
    [duration, pxPerSecond],
  );

  const seekTo = useCallback(
    (clientX: number) => void player?.seek(timeFromClientX(clientX)),
    [player, timeFromClientX],
  );

  // Durante la reproducción, la pista se desplaza para que el cursor no se salga de la vista.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!playing || !el) return;
    const x = currentTime * pxPerSecond;
    if (x < el.scrollLeft || x > el.scrollLeft + el.clientWidth * 0.8) {
      el.scrollLeft = x - el.clientWidth * 0.2;
    }
  }, [currentTime, playing, pxPerSecond]);

  return (
    <div className="timeline">
      <TimelineToolbar pxPerSecond={pxPerSecond} onZoom={setPxPerSecond} />
      <div className="timeline__scroller" ref={scrollerRef}>
        <div className="timeline__content">
          <div className="timeline__inner" ref={innerRef} style={{ width: duration * pxPerSecond }}>
            <TimeRuler duration={duration} pxPerSecond={pxPerSecond} onScrub={seekTo} />
            <div
              className="timeline__track"
              onClick={(e) => {
                if (e.target !== e.currentTarget) return;
                selectClip(null);
                seekTo(e.clientX);
              }}
            >
              {placed.map((clip) => (
                <ClipView
                  key={clip.id}
                  clip={clip}
                  placed={placed}
                  media={mediaById.get(clip.mediaId)}
                  pxPerSecond={pxPerSecond}
                  selected={clip.id === selectedId}
                  timeFromClientX={timeFromClientX}
                />
              ))}
            </div>
            {clips.length > 0 && (
              <div
                className="timeline__playhead"
                style={{ transform: `translateX(${currentTime * pxPerSecond}px)` }}
              />
            )}
          </div>
          {clips.length === 0 && (
            <p className="timeline__empty">Los videos que importes aparecerán aquí</p>
          )}
        </div>
      </div>
    </div>
  );
}
