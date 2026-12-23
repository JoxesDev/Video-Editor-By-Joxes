// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { measureOverlay, overlaysAt } from '@/engine';
import { canvasSize, getImage, useProjectStore, type AspectId, type Overlay } from '@/features/project';
import { usePlaybackStore } from '../store';

const SNAP = 0.015; // distancia (fracción del lienzo) para ajustar al centro

interface OverlayLayerProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  /** Doble toque/clic sobre un texto: abrir su edición. */
  onEditOverlay?: (id: string) => void;
}

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Lienzo de referencia para medir y arrastrar capas (se ven igual a cualquier resolución). */
const projectSize = (aspect: AspectId) => canvasSize(aspect, 720);

/** Medición de texto con el mismo motor que dibuja el lienzo. */
let measureCtx: CanvasRenderingContext2D | null = null;
function boxOf(o: Overlay) {
  const { width, height } = projectSize(useProjectStore.getState().aspect);
  measureCtx ??= document.createElement('canvas').getContext('2d');
  return measureOverlay(measureCtx!, o, width, height, getImage);
}

/**
 * Capa interactiva sobre la vista previa: tocar un texto o imagen lo selecciona, arrastrarlo
 * lo mueve (con ajuste al centro) y la manija de la esquina cambia su tamaño.
 */
export function OverlayLayer({ canvasRef, onEditOverlay }: OverlayLayerProps) {
  const overlays = useProjectStore((s) => s.overlays);
  const aspect = useProjectStore((s) => s.aspect);
  const selectedId = useProjectStore((s) => s.selectedOverlayId);
  // Mientras se reproduce no se muestra el recuadro: así esta capa no se vuelve a calcular
  // (ni a medir el texto) en cada cuadro.
  const playing = usePlaybackStore((s) => s.playing);
  const currentTime = usePlaybackStore((s) => (s.playing ? -1 : s.currentTime));
  const layerRef = useRef<HTMLDivElement>(null);
  const [rect, setRect] = useState<Rect | null>(null);
  const [guides, setGuides] = useState({ x: false, y: false });
  const gesture = useRef<
    | { mode: 'move'; id: string; px: number; py: number; x: number; y: number; started: boolean }
    | { mode: 'scale'; id: string; dist: number; scale: number; started: boolean }
    | null
  >(null);
  const lastTap = useRef({ id: '', time: 0 });

  // Rectángulo donde se ve el lienzo (el canvas usa object-fit: contain).
  useEffect(() => {
    const canvas = canvasRef.current;
    const layer = layerRef.current;
    if (!canvas || !layer) return;
    const size = projectSize(aspect);
    const update = () => {
      const c = canvas.getBoundingClientRect();
      const l = layer.getBoundingClientRect();
      const s = Math.min(c.width / size.width, c.height / size.height);
      const width = size.width * s;
      const height = size.height * s;
      setRect({ left: c.left - l.left + (c.width - width) / 2, top: c.top - l.top + (c.height - height) / 2, width, height });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [canvasRef, aspect]);

  // Los efectos cubren todo el cuadro: no se tocan ni se arrastran en la vista previa.
  const active = playing ? [] : overlaysAt(overlays, currentTime).filter((o) => o.kind !== 'effect');
  const selected = active.find((o) => o.id === selectedId);
  const k = rect ? rect.width / projectSize(aspect).width : 1; // px de pantalla por px del lienzo

  /** Punto de la pantalla → coordenadas del lienzo. */
  const toCanvas = (e: PointerEvent) => {
    const l = layerRef.current!.getBoundingClientRect();
    return { x: (e.clientX - l.left - rect!.left) / k, y: (e.clientY - l.top - rect!.top) / k };
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!rect) return;
    const p = toCanvas(e);
    const project = useProjectStore.getState();
    // La capa de más arriba bajo el dedo (se dibujan en orden, la última encima)
    // Durante la reproducción `active` está vacío: se calcula con el tiempo actual del reproductor.
    const visible = playing
      ? overlaysAt(overlays, usePlaybackStore.getState().currentTime).filter((o) => o.kind !== 'effect')
      : active;
    const hit = [...visible].reverse().find((o) => {
      const b = boxOf(o);
      const margin = 12 / k;
      return Math.abs(p.x - b.cx) <= b.width / 2 + margin && Math.abs(p.y - b.cy) <= b.height / 2 + margin;
    });
    if (!hit) {
      if (project.selectedOverlayId) project.selectOverlay(null);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    usePlaybackStore.getState().player?.pause();
    project.selectOverlay(hit.id);

    // Doble toque sobre la misma capa: editar
    const now = performance.now();
    if (lastTap.current.id === hit.id && now - lastTap.current.time < 350) onEditOverlay?.(hit.id);
    lastTap.current = { id: hit.id, time: now };

    gesture.current = { mode: 'move', id: hit.id, px: e.clientX, py: e.clientY, x: hit.x, y: hit.y, started: false };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || !rect) return;
    const project = useProjectStore.getState();

    if (g.mode === 'move') {
      const dx = (e.clientX - g.px) / rect.width;
      const dy = (e.clientY - g.py) / rect.height;
      if (!g.started) {
        if (Math.hypot(e.clientX - g.px, e.clientY - g.py) < 4) return;
        project.beginEdit();
        g.started = true;
      }
      let x = Math.min(1, Math.max(0, g.x + dx));
      let y = Math.min(1, Math.max(0, g.y + dy));
      const snapX = Math.abs(x - 0.5) < SNAP;
      const snapY = Math.abs(y - 0.5) < SNAP;
      if (snapX) x = 0.5;
      if (snapY) y = 0.5;
      setGuides({ x: snapX, y: snapY });
      project.updateOverlayLive(g.id, { x, y });
    } else {
      const o = project.overlays.find((v) => v.id === g.id);
      if (!o) return;
      const b = boxOf(o);
      const p = toCanvas(e);
      const dist = Math.hypot(p.x - b.cx, p.y - b.cy);
      if (!g.started) {
        project.beginEdit();
        g.started = true;
      }
      project.updateOverlayLive(g.id, { scale: Math.min(8, Math.max(0.1, (g.scale * dist) / g.dist)) });
    }
  };

  const onPointerUp = () => {
    gesture.current = null;
    setGuides({ x: false, y: false });
  };

  const startScale = (e: PointerEvent<HTMLDivElement>) => {
    if (!selected || !rect) return;
    e.stopPropagation();
    layerRef.current?.setPointerCapture(e.pointerId);
    const b = boxOf(selected);
    const p = toCanvas(e);
    gesture.current = { mode: 'scale', id: selected.id, dist: Math.max(1, Math.hypot(p.x - b.cx, p.y - b.cy)), scale: selected.scale, started: false };
  };

  const box = selected && rect ? boxOf(selected) : null;

  return (
    <div
      ref={layerRef}
      className="overlay-layer"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {rect && guides.x && (
        <div className="overlay-guide overlay-guide--v" style={{ left: rect.left + rect.width / 2, top: rect.top, height: rect.height }} />
      )}
      {rect && guides.y && (
        <div className="overlay-guide overlay-guide--h" style={{ top: rect.top + rect.height / 2, left: rect.left, width: rect.width }} />
      )}
      {box && rect && (
        <div
          className="overlay-frame"
          style={{
            left: rect.left + (box.cx - box.width / 2) * k,
            top: rect.top + (box.cy - box.height / 2) * k,
            width: box.width * k,
            height: box.height * k,
          }}
        >
          <div className="overlay-frame__handle" aria-label="Cambiar tamaño" onPointerDown={startScale} />
        </div>
      )}
    </div>
  );
}
