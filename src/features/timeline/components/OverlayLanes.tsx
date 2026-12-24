// SPDX-License-Identifier: GPL-3.0-or-later
import { memo, useRef } from 'react';
import { Film, Image as ImageIcon, Sparkles, Type } from 'lucide-react';
import { overlayLabel, overlayLanes, useProjectStore, type Overlay } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';
import type { DragTarget } from '../hooks/useTimelineGestures';

export const LANE_HEIGHT = 24;
export const LANE_GAP = 3;

interface OverlayLanesProps {
  pxPerSecond: number;
  drag: (DragTarget & { offset: number }) | null;
  /** Filas mínimas a mostrar (en escritorio se deja una vacía a la vista). */
  minLanes?: number;
  /** Alto de cada fila (el celular usa filas más altas). */
  laneHeight?: number;
}

/** Filas de capas (texto/imagen) sobre la pista de video. Se reparten solas para no encimarse. */
export const OverlayLanes = memo(function OverlayLanes({ pxPerSecond, drag, minLanes = 0, laneHeight = LANE_HEIGHT }: OverlayLanesProps) {
  const overlays = useProjectStore((s) => s.overlays);
  const media = useProjectStore((s) => s.media);
  const selectedId = useProjectStore((s) => s.selectedOverlayId);
  const selectOverlay = useProjectStore((s) => s.selectOverlay);
  const { lane, count } = overlayLanes(overlays);
  const lanes = Math.max(count, minLanes);
  if (lanes === 0) return null;

  return (
    <div
      className="overlay-lanes"
      style={{ height: lanes * (laneHeight + LANE_GAP) }}
      onClick={(e) => e.target === e.currentTarget && selectOverlay(null)}
    >
      {overlays.map((o) => {
        const selected = o.id === selectedId;
        const dragging = drag?.type === 'overlay' && drag.id === o.id;
        const mediaId = o.kind === 'image' ? o.imageId : o.kind === 'video' ? o.videoId : undefined;
        const item = mediaId ? media.find((m) => m.id === mediaId) : undefined;
        const thumb = item?.thumbnail;
        return (
          <div
            key={o.id}
            className={`overlay-bar overlay-bar--${o.kind} ${selected ? 'is-selected' : ''} ${dragging ? 'is-dragging' : ''}`}
            data-drag-type="overlay"
            data-drag-id={o.id}
            style={{
              left: o.start * pxPerSecond,
              width: Math.max(6, o.duration * pxPerSecond),
              top: (lane.get(o.id) ?? 0) * (laneHeight + LANE_GAP),
              height: laneHeight,
              transform: dragging ? `translateX(${drag.offset}px)` : undefined,
            }}
            onClick={(e) => {
              e.stopPropagation();
              selectOverlay(o.id);
              // Si el cursor está fuera de la capa, se lleva a su inicio para verla en la vista previa.
              const { player, currentTime } = usePlaybackStore.getState();
              if (currentTime < o.start || currentTime >= o.start + o.duration) void player?.seek(o.start + 0.01);
            }}
          >
            {thumb ? <img className="overlay-bar__thumb" src={thumb} alt="" /> : o.kind === 'text' ? <Type size={12} /> : o.kind === 'video' ? <Film size={12} /> : o.kind === 'effect' ? <Sparkles size={12} /> : <ImageIcon size={12} />}
            <span className="overlay-bar__label">
              {overlayLabel(o)}
              {o.kind === 'video' && (o.speed ?? 1) !== 1 && <span className="clip__badge">{o.speed}x</span>}
              {item?.proxy?.status === 'building' && (
                <span className="clip__proxy"> · optimizando {Math.round(item.proxy.progress * 100)} %</span>
              )}
            </span>
            {selected && !dragging && (
              <>
                <OverlayHandle edge="left" overlay={o} pxPerSecond={pxPerSecond} />
                <OverlayHandle edge="right" overlay={o} pxPerSecond={pxPerSecond} />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
});

/** Manija para cambiar el inicio o el final de una capa. */
function OverlayHandle({ edge, overlay, pxPerSecond }: { edge: 'left' | 'right'; overlay: Overlay; pxPerSecond: number }) {
  const { beginEdit, trimOverlayLive } = useProjectStore.getState();
  const player = usePlaybackStore((s) => s.player);
  const drag = useRef<{ startX: number; start: number; duration: number; started: boolean } | null>(null);

  return (
    <div
      className={`overlay-bar__handle overlay-bar__handle--${edge}`}
      aria-label={edge === 'left' ? 'Cambiar inicio' : 'Cambiar final'}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { startX: e.clientX, start: overlay.start, duration: overlay.duration, started: false };
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const delta = (e.clientX - d.startX) / pxPerSecond;
        if (!d.started) {
          if (delta === 0) return;
          beginEdit();
          d.started = true;
        }
        if (edge === 'left') {
          // El final queda fijo: mover el inicio cambia también la duración.
          const start = Math.min(d.start + delta, d.start + d.duration - 0.2);
          trimOverlayLive(overlay.id, { start, duration: d.start + d.duration - start });
          void player?.previewFrame(Math.max(0, start));
        } else {
          trimOverlayLive(overlay.id, { start: d.start, duration: d.duration + delta });
          void player?.previewFrame(d.start + Math.max(0.2, d.duration + delta) - 0.01);
        }
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
        const started = drag.current?.started;
        drag.current = null;
        if (started) void player?.seek(usePlaybackStore.getState().currentTime);
      }}
      onPointerCancel={() => (drag.current = null)}
    />
  );
}
