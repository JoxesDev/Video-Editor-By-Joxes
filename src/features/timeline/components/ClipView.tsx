// SPDX-License-Identifier: GPL-3.0-or-later
import { memo, useRef } from 'react';
import { VolumeX } from 'lucide-react';
import { clipDuration, useProjectStore, type MediaItem, type PlacedClip } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';

interface ClipViewProps {
  clip: PlacedClip;
  media: MediaItem | undefined;
  pxPerSecond: number;
  selected: boolean;
  /** Desplazamiento en px mientras se arrastra para reordenar (null si no se arrastra). */
  dragOffset: number | null;
}

/**
 * Un clip en la pista. Tocar lo selecciona (y muestra las manijas de recorte).
 * Los gestos de deslizar, pellizcar y mantener presionado para mover los maneja la línea de
 * tiempo (useTimelineGestures); el clip solo se dibuja según ese estado.
 */
export const ClipView = memo(function ClipView({ clip, media, pxPerSecond, selected, dragOffset }: ClipViewProps) {
  const selectClip = useProjectStore((s) => s.selectClip);
  const classes = ['clip', selected && 'is-selected', dragOffset !== null && 'is-dragging']
    .filter(Boolean)
    .join(' ');

  return (
    <div
      className={classes}
      data-drag-type="clip"
      data-drag-id={clip.id}
      style={{
        left: clip.start * pxPerSecond,
        width: (clip.end - clip.start) * pxPerSecond,
        transform: dragOffset !== null ? `translateX(${dragOffset}px) scale(1.04)` : undefined,
        backgroundImage: media?.thumbnail ? `url(${media.thumbnail})` : undefined,
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (!selected) selectClip(clip.id);
      }}
    >
      <span className="clip__label">
        {media?.info?.hasAudio && clip.volume === 0 && <VolumeX size={12} className="clip__muted" />}
        {media?.name} · {(clip.end - clip.start).toFixed(1)}s
        {(clip.speed ?? 1) !== 1 && <span className="clip__badge">{clip.speed}x</span>}
        {clip.filter && clip.filter.preset !== 'none' && <span className="clip__badge">FX</span>}
        {media?.proxy?.status === 'building' && (
          <span className="clip__proxy"> · optimizando {Math.round(media.proxy.progress * 100)} %</span>
        )}
      </span>
      {selected && dragOffset === null && (clip.still || media?.info) && (
        <>
          <TrimHandle edge="left" clip={clip} pxPerSecond={pxPerSecond} />
          <TrimHandle edge="right" clip={clip} pxPerSecond={pxPerSecond} />
        </>
      )}
    </div>
  );
});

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
        // El arrastre está en tiempo de la línea de tiempo; el recorte, en tiempo del archivo.
        const d = delta * (clip.speed ?? 1);
        const range = edge === 'left' ? { in: t.in + d, out: t.out } : { in: t.in, out: t.out + d };
        trimClipLive(clip.id, range);

        // Muestra el frame del borde que se recorta, sin mover el cursor (la pista no se desplaza).
        const updated = useProjectStore.getState().clips.find((c) => c.id === clip.id);
        if (updated) {
          const edgeTime = edge === 'left' ? clip.start : clip.start + clipDuration(updated) - 0.01;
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
