// SPDX-License-Identifier: GPL-3.0-or-later
import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent, type RefObject } from 'react';

const LONG_PRESS_MS = 350; // mantener presionado para levantar un clip
const TOUCH_SLOP_PX = 8; // movimiento mínimo para considerar que es un deslizamiento
const MOUSE_DRAG_PX = 5;
const EDGE_ZONE_PX = 48; // zona en los bordes donde la pista avanza sola al arrastrar
const EDGE_SPEED = 12; // px por cuadro en el borde
const FRICTION = 0.95; // inercia al soltar

interface Point {
  x: number;
  y: number;
}

/** Lo que se puede arrastrar: un clip de la pista principal o una capa (texto/imagen). */
export interface DragTarget {
  type: 'clip' | 'overlay' | 'audio';
  id: string;
}

type Gesture =
  | { kind: 'press'; pointerId: number; start: Point; startScroll: number; target: DragTarget | null; mouse: boolean }
  | { kind: 'pan'; pointerId: number; startX: number; startScroll: number; samples: { x: number; t: number }[] }
  | { kind: 'drag'; pointerId: number; target: DragTarget; startX: number; startScroll: number; lastX: number }
  | { kind: 'pinch'; startDistance: number; startPps: number };

interface Options {
  scrollerRef: RefObject<HTMLDivElement | null>;
  pxPerSecond: number;
  setPxPerSecond: (pps: number) => void;
  clampZoom: (pps: number) => number;
  /** Se llama al empezar cualquier gesto (para pausar la reproducción). */
  onGestureStart: () => void;
  /** Suelta lo arrastrado: posición X final y desplazamiento total en px (incluye el avance de la pista). */
  onDrop: (target: DragTarget, clientX: number, offsetPx: number) => void;
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) || 1;

/**
 * Gestos táctiles de la línea de tiempo, manejados a mano (touch-action: none) para que el
 * navegador no compita con ellos:
 * - 1 dedo: desliza la pista, con inercia al soltar.
 * - 2 dedos: zoom (pellizcar).
 * - Mantener presionado un clip o una capa: lo levanta y se puede arrastrar para moverlo.
 *   Con mouse basta con arrastrarlo. Los elementos arrastrables llevan data-drag-type y data-drag-id.
 */
export function useTimelineGestures(options: Options) {
  const { scrollerRef } = options;
  // Siempre la versión más reciente de las opciones, para que los manejadores sean estables.
  const opts = useRef(options);
  opts.current = options;

  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);
  const longPressTimer = useRef<number | undefined>(undefined);
  const inertiaFrame = useRef(0);
  const edgeFrame = useRef(0);
  const edgeVelocity = useRef(0);
  const suppressClick = useRef(false);

  const [drag, setDrag] = useState<(DragTarget & { offset: number }) | null>(null);

  const stopInertia = () => cancelAnimationFrame(inertiaFrame.current);
  const clearLongPress = () => window.clearTimeout(longPressTimer.current);

  const updateDragOffset = useCallback(() => {
    const g = gesture.current;
    const el = scrollerRef.current;
    if (g?.kind !== 'drag' || !el) return;
    setDrag({ ...g.target, offset: g.lastX - g.startX + (el.scrollLeft - g.startScroll) });
  }, [scrollerRef]);

  // Mientras se arrastra un clip cerca del borde, la pista avanza sola.
  const runEdgeScroll = useCallback(() => {
    const el = scrollerRef.current;
    if (!el || gesture.current?.kind !== 'drag' || edgeVelocity.current === 0) return;
    el.scrollLeft += edgeVelocity.current;
    updateDragOffset();
    edgeFrame.current = requestAnimationFrame(runEdgeScroll);
  }, [scrollerRef, updateDragOffset]);

  const startDrag = useCallback(
    (g: Extract<Gesture, { kind: 'press' }>, x: number) => {
      if (!g.target) return;
      gesture.current = {
        kind: 'drag',
        pointerId: g.pointerId,
        target: g.target,
        startX: g.start.x,
        startScroll: g.startScroll,
        lastX: x,
      };
      suppressClick.current = true;
      navigator.vibrate?.(12);
      updateDragOffset();
    },
    [updateDragOffset],
  );

  const onMove = useCallback(
    (e: globalThis.PointerEvent) => {
      if (!pointers.current.has(e.pointerId)) return;
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const g = gesture.current;
      const el = scrollerRef.current;
      if (!g || !el) return;

      if (g.kind === 'pinch') {
        const [a, b] = [...pointers.current.values()];
        if (a && b) {
          const { setPxPerSecond, clampZoom } = opts.current;
          setPxPerSecond(clampZoom(g.startPps * (distance(a, b) / g.startDistance)));
        }
        return;
      }
      if (g.pointerId !== e.pointerId) return;

      if (g.kind === 'press') {
        const dx = e.clientX - g.start.x;
        const dy = e.clientY - g.start.y;
        if (Math.hypot(dx, dy) < (g.mouse ? MOUSE_DRAG_PX : TOUCH_SLOP_PX)) return;
        clearLongPress();
        if (g.mouse && g.target) {
          startDrag(g, e.clientX); // con mouse, arrastrar un clip o capa lo mueve directamente
        } else {
          suppressClick.current = true;
          gesture.current = {
            kind: 'pan',
            pointerId: g.pointerId,
            startX: g.start.x,
            startScroll: g.startScroll,
            samples: [],
          };
        }
      }

      const current = gesture.current;
      if (current?.kind === 'pan') {
        el.scrollLeft = current.startScroll - (e.clientX - current.startX);
        current.samples.push({ x: e.clientX, t: e.timeStamp });
        if (current.samples.length > 5) current.samples.shift();
      } else if (current?.kind === 'drag') {
        current.lastX = e.clientX;
        const rect = el.getBoundingClientRect();
        const wasStill = edgeVelocity.current === 0;
        edgeVelocity.current =
          e.clientX < rect.left + EDGE_ZONE_PX
            ? -EDGE_SPEED
            : e.clientX > rect.right - EDGE_ZONE_PX
              ? EDGE_SPEED
              : 0;
        if (wasStill && edgeVelocity.current !== 0) edgeFrame.current = requestAnimationFrame(runEdgeScroll);
        updateDragOffset();
      }
    },
    [scrollerRef, startDrag, runEdgeScroll, updateDragOffset],
  );

  const onUp = useCallback(
    (e: globalThis.PointerEvent) => {
      if (!pointers.current.delete(e.pointerId)) return;
      const g = gesture.current;
      const el = scrollerRef.current;

      if (pointers.current.size === 0) {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      }
      clearLongPress();

      if (g?.kind === 'drag' && g.pointerId === e.pointerId) {
        edgeVelocity.current = 0;
        cancelAnimationFrame(edgeFrame.current);
        if (e.type !== 'pointercancel' && el) {
          opts.current.onDrop(g.target, e.clientX, e.clientX - g.startX + (el.scrollLeft - g.startScroll));
        }
        setDrag(null);
        gesture.current = null;
      } else if (g?.kind === 'pan' && g.pointerId === e.pointerId && el) {
        // Inercia: sigue desplazando con la velocidad del final del gesto.
        const s = g.samples;
        let velocity = s.length >= 2 ? (s[s.length - 1].x - s[0].x) / (s[s.length - 1].t - s[0].t || 1) : 0;
        let last = performance.now();
        const step = (now: number) => {
          const dt = now - last;
          last = now;
          el.scrollLeft -= velocity * dt;
          velocity *= Math.pow(FRICTION, dt / 16);
          if (Math.abs(velocity) > 0.02) inertiaFrame.current = requestAnimationFrame(step);
        };
        if (Math.abs(velocity) > 0.1) inertiaFrame.current = requestAnimationFrame(step);
        gesture.current = null;
      } else if (g?.kind === 'pinch') {
        // Al levantar un dedo termina el zoom; no se convierte en deslizamiento.
        if (pointers.current.size === 0) gesture.current = null;
      } else if (g?.kind === 'press') {
        gesture.current = null; // fue un toque: lo resuelve el click normal
      }
    },
    [scrollerRef, onMove],
  );

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = scrollerRef.current;
    if (!el) return;
    stopInertia();
    opts.current.onGestureStart();
    suppressClick.current = false;

    if (pointers.current.size === 0) {
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (pointers.current.size === 2) {
      // Segundo dedo: zoom. Cancela lo que estaba haciendo el primero (salvo un arrastre de clip).
      if (gesture.current?.kind === 'drag') return;
      clearLongPress();
      const [a, b] = [...pointers.current.values()];
      gesture.current = { kind: 'pinch', startDistance: distance(a, b), startPps: opts.current.pxPerSecond };
      suppressClick.current = true;
      return;
    }
    if (pointers.current.size > 2) return;

    const dragEl = (e.target as HTMLElement).closest<HTMLElement>('[data-drag-id]');
    const press: Extract<Gesture, { kind: 'press' }> = {
      kind: 'press',
      pointerId: e.pointerId,
      start: { x: e.clientX, y: e.clientY },
      startScroll: el.scrollLeft,
      target: dragEl
        ? { type: dragEl.dataset.dragType as DragTarget['type'], id: dragEl.dataset.dragId! }
        : null,
      mouse: e.pointerType === 'mouse',
    };
    gesture.current = press;

    if (press.target && !press.mouse) {
      longPressTimer.current = window.setTimeout(() => {
        if (gesture.current === press) startDrag(press, pointers.current.get(press.pointerId)?.x ?? press.start.x);
      }, LONG_PRESS_MS);
    }
  };

  /** Evita que un deslizamiento o arrastre termine contando como toque (seleccionar). */
  const onClickCapture = (e: MouseEvent) => {
    if (suppressClick.current) {
      e.stopPropagation();
      suppressClick.current = false;
    }
  };

  useEffect(
    () => () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      clearLongPress();
      stopInertia();
      cancelAnimationFrame(edgeFrame.current);
    },
    [onMove, onUp],
  );

  return { onPointerDown, onClickCapture, drag };
}
