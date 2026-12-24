// SPDX-License-Identifier: GPL-3.0-or-later
import { type CSSProperties, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, Layers, Music, Plus, SkipBack, SkipForward, Video, ZoomIn, ZoomOut } from 'lucide-react';
import { IconButton } from '@/shared/ui';
import { formatTimecode } from '@/shared/lib/time';
import { useFilePicker } from '@/shared/hooks/useFilePicker';
import { useImportMedia } from '@/features/media-library';
import { audioLanes, ensureWaveform, layoutClips, overlayLanes, projectDuration, useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';
import { EFFECT_DRAG_TYPE, addEffectAtCursor } from '@/features/effects';
import { useTimelineShortcuts } from '../hooks/useTimelineShortcuts';
import { useTimelineGestures } from '../hooks/useTimelineGestures';
import { ClipView } from './ClipView';
import { AUDIO_LANE_HEIGHT as AUDIO_ROW_HEIGHT, AudioLanes } from '@/features/audio-track';
import { Blend } from 'lucide-react';
import { useToolView } from '@/features/toolbox/store';
import { TimeRuler } from './TimeRuler';
import { TimelineToolbar } from './TimelineToolbar';
import { Waveform } from './Waveform';
import { LANE_GAP, LANE_HEIGHT, OverlayLanes } from './OverlayLanes';

const ZOOM = { min: 8, max: 400, step: 1.5, initial: 60 };
const clampZoom = (pps: number) => Math.min(ZOOM.max, Math.max(ZOOM.min, pps));
const AUDIO_LANE_HEIGHT = 34;

/** Celular: regla (28), pista principal (52 como mínimo) y márgenes. */
const MOBILE_BASE_HEIGHT = 96;
/** Celular: filas altas para el dedo; con muchas se achican para que la pista principal no desaparezca. */
const mobileLaneHeight = (rows: number) => (rows <= 2 ? 30 : Math.max(15, Math.min(28, Math.floor(93 / rows) - LANE_GAP)));

interface TimelineProps {
  /**
   * mobile: cursor fijo al centro, se desliza la pista (estilo editor de celular).
   * desktop: el cursor se mueve, la regla se arrastra, barra de herramientas y pista de audio.
   */
  variant?: 'mobile' | 'desktop';
  onAddText?: () => void;
  onAddImage?: () => void;
  /** Escritorio: mostrar la biblioteca de efectos. */
  onAddEffect?: () => void;
}

/**
 * Línea de tiempo. En ambas variantes: pellizcar o Ctrl+rueda cambia el zoom, mantener
 * presionado (o arrastrar con el mouse) un clip lo mueve, y las manijas recortan.
 */
export function Timeline({ variant = 'mobile', onAddText, onAddImage, onAddEffect }: TimelineProps) {
  const desktop = variant === 'desktop';
  const clips = useProjectStore((s) => s.clips);
  const media = useProjectStore((s) => s.media);
  const selectedId = useProjectStore((s) => s.selectedClipId);
  const selectClip = useProjectStore((s) => s.selectClip);
  const moveClip = useProjectStore((s) => s.moveClip);
  const overlays = useProjectStore((s) => s.overlays);
  const selectedOverlayId = useProjectStore((s) => s.selectedOverlayId);
  const selectedAudioId = useProjectStore((s) => s.selectedAudioId);
  const player = usePlaybackStore((s) => s.player);
  // El tiempo actual NO se lee como estado: cambia 60 veces por segundo al reproducir y
  // redibujaría toda la línea de tiempo (clips, ondas, capas) en cada cuadro. El cursor y el
  // desplazamiento se actualizan directo en el DOM (ver más abajo).
  const playheadRef = useRef<HTMLDivElement>(null);

  const [pxPerSecond, setPxPerSecond] = useState(ZOOM.initial);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  useTimelineShortcuts();
  const importMedia = useImportMedia();
  const openPicker = useFilePicker(importMedia, 'video/*,image/*');

  const placed = useMemo(() => layoutClips(clips), [clips]);
  const audioTrack = useProjectStore((s) => s.audioClips);
  const duration = projectDuration(clips, overlays, audioTrack);
  const laneCount = Math.max(overlayLanes(overlays).count, desktop ? 1 : 0);
  const mobileRows = laneCount + audioLanes(audioTrack).count;
  const rowHeight = mobileLaneHeight(mobileRows);
  const mediaById = useMemo(() => new Map(media.map((m) => [m.id, m])), [media]);

  /** Convierte una posición X de la pantalla en tiempo de la línea de tiempo. */
  const timeFromClientX = useCallback(
    (clientX: number) => {
      const left = innerRef.current?.getBoundingClientRect().left ?? 0;
      return Math.max(0, Math.min(duration, (clientX - left) / pxPerSecond));
    },
    [duration, pxPerSecond],
  );

  useLayoutEffect(() => {
    const follow = ({ currentTime, playing }: { currentTime: number; playing: boolean }) => {
      const el = scrollerRef.current;
      if (!el) return;
      const x = currentTime * pxPerSecond;
      if (playheadRef.current) playheadRef.current.style.left = `${x}px`;
      if (!desktop) {
        // Celular: el cursor manda; la pista se desplaza para dejarlo al centro.
        if (Math.abs(el.scrollLeft - x) > 1) el.scrollLeft = x;
      } else if (x < el.scrollLeft || x > el.scrollLeft + el.clientWidth - 80) {
        // Escritorio: la vista sigue al cursor cuando se sale de pantalla.
        el.scrollLeft = Math.max(0, x - (playing ? 40 : el.clientWidth / 3));
      }
    };
    follow(usePlaybackStore.getState());
    return usePlaybackStore.subscribe((s, prev) => {
      if (s.currentTime !== prev.currentTime || s.playing !== prev.playing) follow(s);
    });
  }, [desktop, pxPerSecond, duration]);

  // Celular: deslizar la pista mueve el tiempo.
  const onScroll = () => {
    const el = scrollerRef.current;
    if (desktop || !el || !player) return;
    const t = el.scrollLeft / pxPerSecond;
    if (Math.abs(t - usePlaybackStore.getState().currentTime) * pxPerSecond <= 1) return;
    void player.seek(t);
  };

  // Escritorio: Ctrl/Cmd + rueda = zoom alrededor del mouse; la rueda sola desplaza en horizontal.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!desktop || !el) return;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const inner = innerRef.current?.getBoundingClientRect();
        if (!inner) return;
        setPxPerSecond((pps) => {
          const next = clampZoom(pps * Math.exp(-e.deltaY * 0.002));
          const t = (e.clientX - inner.left) / pps;
          // Mantiene bajo el mouse el mismo instante.
          requestAnimationFrame(() => (el.scrollLeft += t * (next - pps)));
          return next;
        });
      } else if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        el.scrollLeft += e.deltaY;
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [desktop]);

  const gestures = useTimelineGestures({
    scrollerRef,
    pxPerSecond,
    setPxPerSecond,
    clampZoom,
    // Tocar la pista mientras se reproduce la pausa (como en los editores móviles).
    onGestureStart: () => {
      if (!desktop && usePlaybackStore.getState().playing) player?.pause();
    },
    onDrop: (target, clientX, offsetPx) => {
      const project = useProjectStore.getState();
      if (target.type === 'audio') {
        // El audio también se mueve libremente en el tiempo.
        const a = project.audioClips.find((x) => x.id === target.id);
        if (a) project.moveAudio(target.id, a.start + offsetPx / pxPerSecond);
        project.selectAudio(target.id);
        return;
      }
      if (target.type === 'overlay') {
        // Las capas se mueven libremente en el tiempo.
        const overlay = project.overlays.find((o) => o.id === target.id);
        if (overlay) project.moveOverlay(target.id, overlay.start + offsetPx / pxPerSecond);
        project.selectOverlay(target.id);
        return;
      }
      // Clip: su nuevo lugar es tras los clips cuyo centro queda a la izquierda.
      const t = timeFromClientX(clientX);
      const index = placed.filter((p) => p.id !== target.id && (p.start + p.end) / 2 < t).length;
      moveClip(target.id, index);
      selectClip(target.id);
    },
  });

  const zoomBy = (factor: number) => setPxPerSecond((pps) => clampZoom(pps * factor));
  const seekToClientX = useCallback(
    (clientX: number) => void player?.seek(timeFromClientX(clientX)),
    [player, timeFromClientX],
  );
  const audioClips = placed.filter((c) => mediaById.get(c.mediaId)?.info?.hasAudio);

  // Las formas de onda se calculan solo en escritorio, que es donde se muestran.
  const audioMediaIds = [...new Set(audioClips.map((c) => c.mediaId))].join(',');
  useEffect(() => {
    if (desktop && audioMediaIds) audioMediaIds.split(',').forEach(ensureWaveform);
  }, [desktop, audioMediaIds]);

  return (
    <div
      className={`timeline timeline--${variant}`}
      style={desktop ? undefined : ({ '--rows-height': `${MOBILE_BASE_HEIGHT + mobileRows * (rowHeight + LANE_GAP)}px` } as CSSProperties)}
      // Arrastrar archivos desde el computador a la línea de tiempo los importa.
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        // Un efecto arrastrado desde la biblioteca: se agrega donde se soltó.
        const effect = e.dataTransfer.getData(EFFECT_DRAG_TYPE);
        if (effect) {
          const left = innerRef.current?.getBoundingClientRect().left ?? 0;
          const t = Math.max(0, (e.clientX - left) / pxPerSecond);
          void player?.seek(t).then(() => addEffectAtCursor(effect));
          return;
        }
        const files = Array.from(e.dataTransfer.files).filter((f) => /^(video|image)\//.test(f.type));
        if (files.length) void importMedia(files);
      }}
    >
      {desktop ? (
        <TimelineToolbar
          pxPerSecond={pxPerSecond}
          zoomRange={ZOOM}
          onZoom={(pps) => setPxPerSecond(clampZoom(pps))}
          onAddText={onAddText}
          onAddImage={onAddImage}
          onAddEffect={onAddEffect}
        />
      ) : (
        <div className="timeline__side">
          <IconButton label="Ir al inicio" icon={<SkipBack size={20} />} onClick={() => void player?.seek(0)} />
          <IconButton label="Ir al final" icon={<SkipForward size={20} />} onClick={() => void player?.seek(duration)} />
          <IconButton label="Alejar" icon={<ZoomOut size={20} />} onClick={() => zoomBy(1 / ZOOM.step)} />
          <IconButton label="Acercar" icon={<ZoomIn size={20} />} onClick={() => zoomBy(ZOOM.step)} />
        </div>
      )}

      <div className="timeline__body">
        {desktop && (
          <div className="timeline__heads" aria-hidden="true">
            <span className="timeline__head timeline__head--ruler" />
            <span className="timeline__head timeline__head--lanes" style={{ height: laneCount * (LANE_HEIGHT + 3) }}>
              <Layers size={16} /> Capas
            </span>
            <span className="timeline__head timeline__head--video">
              <Video size={16} /> Video
            </span>
            <span className="timeline__head timeline__head--audio">
              <Music size={16} /> Audio
            </span>
          </div>
        )}

        <div className="timeline__main">
          <div
            className="timeline__scroller"
            ref={scrollerRef}
            onScroll={onScroll}
            onPointerDown={gestures.onPointerDown}
            onClickCapture={gestures.onClickCapture}
          >
            <div className="timeline__content">
              <div className="timeline__inner" ref={innerRef} style={{ width: duration * pxPerSecond }}>
                {(duration > 0 || desktop) && (
                  <TimeRuler
                    duration={Math.max(duration, desktop ? 30 : 0)}
                    pxPerSecond={pxPerSecond}
                    onSeek={seekToClientX}
                    scrubbable={desktop}
                  />
                )}
                <OverlayLanes pxPerSecond={pxPerSecond} drag={gestures.drag} minLanes={desktop ? 1 : 0} laneHeight={desktop ? LANE_HEIGHT : rowHeight} />
                <div className="timeline__track" onClick={(e) => e.target === e.currentTarget && selectClip(null)}>
                  {/* Solo hay capas o audio: la pista principal se muestra vacía, aparte de las capas. */}
                  {clips.length === 0 && duration > 0 && (
                    <button className="timeline__empty-track" onClick={openPicker}>
                      <Plus size={16} /> Video principal
                    </button>
                  )}
                  {placed.map((clip) => (
                    <ClipView
                      key={clip.id}
                      clip={clip}
                      media={mediaById.get(clip.mediaId)}
                      pxPerSecond={pxPerSecond}
                      selected={clip.id === selectedId}
                      dragOffset={gestures.drag?.type === 'clip' && gestures.drag.id === clip.id ? gestures.drag.offset : null}
                    />
                  ))}
                  {placed.slice(1).map((clip) => (
                    <button
                      key={`j-${clip.id}`}
                      className={`timeline__junction${clip.transitionDuration > 0 ? ' has-transition' : ''}`}
                      style={{ left: (clip.start + clip.transitionDuration / 2) * pxPerSecond }}
                      aria-label={clip.transitionDuration > 0 ? 'Editar transición' : 'Agregar transición'}
                      onClick={(e) => {
                        e.stopPropagation();
                        selectClip(clip.id);
                        useToolView.getState().open('transition', clip.id);
                      }}
                    >
                      {clip.transitionDuration > 0 ? <Blend size={14} /> : <Plus size={14} />}
                    </button>
                  ))}
                </div>

                {desktop && (
                  <div className="timeline__audio" onClick={(e) => e.target === e.currentTarget && selectClip(null)}>
                    {audioClips.map((clip) => {
                      const m = mediaById.get(clip.mediaId);
                      const width = (clip.end - clip.start) * pxPerSecond;
                      const dragging = gestures.drag?.type === 'clip' && gestures.drag.id === clip.id;
                      return (
                        <div
                          key={clip.id}
                          className={`audio-clip ${clip.id === selectedId ? 'is-selected' : ''} ${clip.volume === 0 ? 'is-muted' : ''}`}
                          style={{
                            left: clip.start * pxPerSecond,
                            width,
                            transform: dragging ? `translateX(${gestures.drag!.offset}px)` : undefined,
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            selectClip(clip.id);
                          }}
                        >
                          {m?.waveform && (
                            <Waveform
                              peaks={m.waveform}
                              from={clip.in}
                              to={clip.out}
                              width={width}
                              height={AUDIO_LANE_HEIGHT - 4}
                              volume={clip.volume}
                            />
                          )}
                          <span className="audio-clip__volume">{Math.round(clip.volume * 100)}%</span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <AudioLanes pxPerSecond={pxPerSecond} drag={gestures.drag} laneHeight={desktop ? AUDIO_ROW_HEIGHT : rowHeight} />

                {desktop && (
                  <div ref={playheadRef} className="timeline__playhead timeline__playhead--moving" />
                )}
              </div>
            </div>
          </div>

          {!desktop && (
            <>
              {/* Cursor fijo al centro con la píldora del tiempo actual */}
              <div className="timeline__playhead" />
              <NowPill />
              {duration > 0 && <span className="timeline__pill timeline__pill--total">{formatTimecode(duration)}</span>}
            </>
          )}

          {/* Sin clips: botón para agregar (en el celular, justo donde está el cursor) */}
          {clips.length === 0 && duration === 0 && (
            <button className="timeline__add" onClick={openPicker}>
              <Plus size={22} />
              {desktop ? 'Agregar video o arrastrar archivos aquí' : 'Agregar video'}
            </button>
          )}

          {!desktop && (selectedId || selectedOverlayId || selectedAudioId) && (
            <IconButton
              className="timeline__done"
              variant="solid"
              label="Listo"
              icon={<Check size={22} />}
              onClick={() => {
                selectClip(null);
                useProjectStore.getState().selectOverlay(null);
                useProjectStore.getState().selectAudio(null);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/** Píldora con el tiempo actual: solo ella se vuelve a dibujar mientras avanza el video. */
function NowPill() {
  const currentTime = usePlaybackStore((s) => s.currentTime);
  return <span className="timeline__pill timeline__pill--now">{formatTimecode(currentTime)}</span>;
}
