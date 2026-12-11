// SPDX-License-Identifier: GPL-3.0-or-later
import { useRef, useState, type PointerEvent } from 'react';
import { VolumeX } from 'lucide-react';
import { useProjectStore, type MediaItem, type PlacedClip } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';

const DRAG_THRESHOLD_PX = 6;

interface ClipViewProps {
  clip: PlacedClip;
  placed: PlacedClip[];
  media: MediaItem | undefined;
  pxPerSecond: number;
  selected: boolean;
  timeFromClientX: (clientX: number) => number;
}

/**
 * Un clip en la pista. Tocar lo selecciona. Seleccionado, se puede arrastrar para reordenarlo
 * y recortar con las manijas de los bordes. (Sin seleccionar, deslizar mueve la pista).
 */
export function ClipView({ clip, placed, media, pxPerSecond, selected, timeFromClientX }: ClipViewProps) {
  const selectClip = useProjectStore((s) => s.selectClip);
  const moveClip = useProjectStore((s) => s.moveClip);
  const [dragOffset, setDragOffset] = useState<number | null>(null);
  const drag = useRef<{ startX: number; moved: boolean } | null>(null);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!selected) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { startX: e.clientX, moved: false };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) < DRAG_THRESHOLD_PX) return;
    d.moved = true;
    setDragOffset(dx);
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current?.moved) {
      // Nueva posición: cuántos de los otros clips quedan a la izquierda del dedo.
      const t = timeFromClientX(e.clientX);
      const target = placed.filter((p) => p.id !== clip.id && (p.start + p.end) / 2 < t).length;
      moveClip(clip.id, target);
    }
    drag.current = null;
    setDragOffset(null);
  };

  const classes = ['clip', selected && 'is-selected', dragOffset !== null && 'is-dragging']
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={classes}
      style={{
        left: clip.start * pxPerSecond,
        width: (clip.end - clip.start) * pxPerSecond,
        transform: dragOffset !== null ? `translateX(${dragOffset}px)` : undefined,
        backgroundImage: media?.thumbnail ? `url(${media.thumbnail})` : undefined,
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (!selected) selectClip(clip.id);
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <span className="clip__label">
        {media?.info?.hasAudio && clip.volume === 0 && <VolumeX size={12} className="clip__muted" />}
        {media?.name} · {(clip.end - clip.start).toFixed(1)}s
      </span>
      {selected && media?.info && (
        <>
          <TrimHandle edge="left" clip={clip} pxPerSecond={pxPerSecond} />
          <TrimHandle edge="right" clip={clip} pxPerSecond={pxPerSecond} />
        </>
      )}
    </div>
  );
}

interface TrimHandleProps {
  edge: 'left' | 'right';
  clip: PlacedClip;
  pxPerSecond: number;
}

/** Manija para recortar el inicio o el final de un clip arrastrando. */
function TrimHandle({ edge, clip, pxPerSecond }: TrimHandleProps) {
  const beginEdit = useProjectStore((s) => s.beginEdit);
  const trimClipLive = useProjectStore((s) => s.trimClipLive);
  const player = usePlaybackStore((s) => s.player);
  const trim = useRef<{ startX: number; in: number; out: number; started: boolean } | null>(null);

  return (
    <div
      className={`clip__handle clip__handle--${edge}`}
      aria-label={edge === 'left' ? 'Recortar inicio' : 'Recortar final'}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        trim.current = { startX: e.clientX, in: clip.in, out: clip.out, started: false };
      }}
      onPointerMove={(e) => {
        const t = trim.current;
        if (!t) return;
        const delta = (e.clientX - t.startX) / pxPerSecond;
        if (!t.started) {
          if (delta === 0) return;
          beginEdit(); // un solo punto de deshacer por arrastre
          t.started = true;
        }
        const range =
          edge === 'left' ? { in: t.in + delta, out: t.out } : { in: t.in, out: t.out + delta };
        trimClipLive(clip.id, range);

        // Muestra el frame del borde que se recorta, sin mover el cursor (la pista no se desplaza).
        const updated = useProjectStore.getState().clips.find((c) => c.id === clip.id);
        if (updated) {
          const edgeTime = edge === 'left' ? clip.start : clip.start + (updated.out - updated.in) - 0.01;
          void player?.previewFrame(edgeTime);
        }
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        const started = trim.current?.started;
        trim.current = null;
        // Vuelve a mostrar el frame del cursor.
        if (started) void player?.seek(usePlaybackStore.getState().currentTime);
      }}
      onPointerCancel={() => (trim.current = null)}
    />
  );
}
