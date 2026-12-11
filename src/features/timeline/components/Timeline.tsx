// SPDX-License-Identifier: GPL-3.0-or-later
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, Plus, SkipBack, SkipForward, ZoomIn, ZoomOut } from 'lucide-react';
import { IconButton } from '@/shared/ui';
import { formatTimecode } from '@/shared/lib/time';
import { useFilePicker } from '@/shared/hooks/useFilePicker';
import { useImportMedia } from '@/features/media-library';
import { layoutClips, useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';
import { useTimelineShortcuts } from '../hooks/useTimelineShortcuts';
import { useTimelineGestures } from '../hooks/useTimelineGestures';
import { ClipView } from './ClipView';
import { TimeRuler } from './TimeRuler';

const ZOOM = { min: 8, max: 400, step: 1.5, initial: 60 };
const clampZoom = (pps: number) => Math.min(ZOOM.max, Math.max(ZOOM.min, pps));

/**
 * Línea de tiempo con el cursor fijo al centro: se desliza la pista (no el cursor) para
 * moverse en el tiempo. Pellizcar con dos dedos cambia el zoom y mantener presionado un clip
 * permite moverlo.
 */
export function Timeline() {
  const clips = useProjectStore((s) => s.clips);
  const media = useProjectStore((s) => s.media);
  const selectedId = useProjectStore((s) => s.selectedClipId);
  const selectClip = useProjectStore((s) => s.selectClip);
  const moveClip = useProjectStore((s) => s.moveClip);
  const player = usePlaybackStore((s) => s.player);
  const currentTime = usePlaybackStore((s) => s.currentTime);

  const [pxPerSecond, setPxPerSecond] = useState(ZOOM.initial);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  useTimelineShortcuts();
  const openPicker = useFilePicker(useImportMedia());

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

  // El cursor manda: cuando cambia el tiempo (reproducción, seek, zoom) se desplaza la pista.
  useLayoutEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const x = currentTime * pxPerSecond;
    if (Math.abs(el.scrollLeft - x) > 1) el.scrollLeft = x;
  }, [currentTime, pxPerSecond, duration]);

  // Y al revés: si el usuario desliza la pista, se mueve el tiempo.
  const onScroll = () => {
    const el = scrollerRef.current;
    if (!el || !player) return;
    const t = el.scrollLeft / pxPerSecond;
    if (Math.abs(t - usePlaybackStore.getState().currentTime) * pxPerSecond <= 1) return;
    void player.seek(t);
  };

  const gestures = useTimelineGestures({
    scrollerRef,
    pxPerSecond,
    setPxPerSecond,
    clampZoom,
    // Tocar la pista mientras se reproduce la pausa (como en los editores móviles).
    onGestureStart: () => {
      if (usePlaybackStore.getState().playing) player?.pause();
    },
    // Al soltar un clip: su nuevo lugar es tras los clips cuyo centro queda a la izquierda del dedo.
    onDrop: (clipId, clientX) => {
      const t = timeFromClientX(clientX);
      const target = placed.filter((p) => p.id !== clipId && (p.start + p.end) / 2 < t).length;
      moveClip(clipId, target);
      selectClip(clipId);
    },
  });

  const zoom = (factor: number) => setPxPerSecond((pps) => clampZoom(pps * factor));
  const seekToClientX = (clientX: number) => void player?.seek(timeFromClientX(clientX));

  return (
    <div className="timeline">
      <div className="timeline__side">
        <IconButton label="Ir al inicio" icon={<SkipBack size={20} />} onClick={() => void player?.seek(0)} />
        <IconButton
          label="Ir al final"
          icon={<SkipForward size={20} />}
          onClick={() => void player?.seek(duration)}
        />
        <IconButton label="Alejar" icon={<ZoomOut size={20} />} onClick={() => zoom(1 / ZOOM.step)} />
        <IconButton label="Acercar" icon={<ZoomIn size={20} />} onClick={() => zoom(ZOOM.step)} />
      </div>

      <div className="timeline__main">
        <div
          className="timeline__scroller"
          ref={scrollerRef}
          onScroll={onScroll}
          onPointerDown={gestures.onPointerDown}
          onClickCapture={gestures.onClickCapture}
          onWheel={() => usePlaybackStore.getState().playing && player?.pause()}
        >
          <div className="timeline__content">
            <div className="timeline__inner" ref={innerRef} style={{ width: duration * pxPerSecond }}>
              {duration > 0 && (
                <TimeRuler duration={duration} pxPerSecond={pxPerSecond} onSeek={seekToClientX} />
              )}
              <div
                className="timeline__track"
                onClick={(e) => e.target === e.currentTarget && selectClip(null)}
              >
                {placed.map((clip) => (
                  <ClipView
                    key={clip.id}
                    clip={clip}
                    media={mediaById.get(clip.mediaId)}
                    pxPerSecond={pxPerSecond}
                    selected={clip.id === selectedId}
                    dragOffset={gestures.drag?.clipId === clip.id ? gestures.drag.offset : null}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Cursor fijo al centro con la píldora del tiempo actual */}
        <div className="timeline__playhead" />
        <span className="timeline__pill timeline__pill--now">{formatTimecode(currentTime)}</span>
        {duration > 0 && (
          <span className="timeline__pill timeline__pill--total">{formatTimecode(duration)}</span>
        )}

        {/* Sin clips: el primer video irá justo donde está el cursor */}
        {clips.length === 0 && (
          <button className="timeline__add" onClick={openPicker}>
            <Plus size={22} />
            Agregar video
          </button>
        )}

        {selectedId && (
          <IconButton
            className="timeline__done"
            variant="solid"
            label="Listo"
            icon={<Check size={22} />}
            onClick={() => selectClip(null)}
          />
        )}
      </div>
    </div>
  );
}
