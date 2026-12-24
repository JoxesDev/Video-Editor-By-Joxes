// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { sampleColor } from '@/engine';
import { nowTime, usePlaybackStore } from '@/features/preview';
import type { ImageOverlay, VideoOverlay } from '@/features/project';
import { IconButton } from '@/shared/ui';
import { toast } from '@/shared/lib/toast';
import { layerFrame, pixelsOf } from '../lib/layerFrame';

interface ColorDropperProps {
  overlay: ImageOverlay | VideoOverlay;
  onPick: (color: string) => void;
  onClose: () => void;
}

/** Tamaño de la lupa y cuántos píxeles de la imagen muestra a lo ancho. */
const LOUPE = 92;
const LOUPE_PIXELS = 13;

/**
 * Cuentagotas: muestra el cuadro original de la capa, en grande, sobre la vista previa. Se toca o
 * se arrastra para elegir; una lupa sobre el dedo muestra el color exacto, y al soltar queda elegido.
 */
export function ColorDropper({ overlay, onPick, onClose }: ColorDropperProps) {
  // Se toma el cuadro una sola vez, al abrir.
  const [opened] = useState(overlay);
  const [frame, setFrame] = useState<{ canvas: HTMLCanvasElement; pixels: ImageData } | null>(null);
  const [area, setArea] = useState(previewArea);
  const [point, setPoint] = useState<{ x: number; y: number; color: string } | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loupeRef = useRef<HTMLCanvasElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    let alive = true;
    let loaded: HTMLCanvasElement | null = null;
    const free = () => {
      if (loaded) loaded.width = loaded.height = 0;
    };
    usePlaybackStore.getState().player?.pause();
    const fail = () => {
      toast('No se pudo leer el cuadro de la capa');
      closeRef.current();
    };
    layerFrame(opened, nowTime()).then((canvas) => {
      loaded = canvas;
      if (!alive) return free();
      if (canvas) setFrame({ canvas, pixels: pixelsOf(canvas) });
      else fail();
    }, () => alive && fail());
    const onResize = () => setArea(previewArea());
    window.addEventListener('resize', onResize);
    return () => {
      alive = false;
      free();
      window.removeEventListener('resize', onResize);
    };
  }, [opened]);

  useEffect(() => {
    if (frame) canvasRef.current?.getContext('2d')?.drawImage(frame.canvas, 0, 0);
  }, [frame]);

  /** Punto tocado, en fracción (0–1) de la imagen. */
  const locate = (e: PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect();
    const clamp = (v: number) => Math.max(0, Math.min(0.9999, v));
    return { u: clamp((e.clientX - r.left) / r.width), v: clamp((e.clientY - r.top) / r.height), r };
  };

  const show = (e: PointerEvent) => {
    if (!frame) return;
    const { u, v, r } = locate(e);
    setPoint({ x: r.left + u * r.width - area.left, y: r.top + v * r.height - area.top, color: sampleColor(frame.pixels, u, v) });
    const ctx = loupeRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, LOUPE, LOUPE);
    const cell = LOUPE / LOUPE_PIXELS;
    const px = Math.floor(u * frame.canvas.width) - (LOUPE_PIXELS - 1) / 2;
    const py = Math.floor(v * frame.canvas.height) - (LOUPE_PIXELS - 1) / 2;
    ctx.drawImage(frame.canvas, -px * cell, -py * cell, frame.canvas.width * cell, frame.canvas.height * cell);
  };

  const pick = (e: PointerEvent) => {
    if (!frame || !point) return;
    const { u, v } = locate(e);
    onPick(sampleColor(frame.pixels, u, v));
  };

  // La imagen entra completa y centrada (el lienzo mide lo mismo que se ve, sin bandas).
  const fit = frame ? Math.min(area.width / frame.canvas.width, area.height / frame.canvas.height) : 1;
  const size = frame && { width: frame.canvas.width * fit, height: frame.canvas.height * fit };

  // La lupa va arriba del dedo; cerca del borde de arriba, al costado.
  const above = !!point && point.y > LOUPE + 24;
  const side = point && point.x > area.width / 2 ? -1 : 1;
  const loupe = point && {
    left: Math.max(LOUPE / 2, Math.min(area.width - LOUPE / 2, above ? point.x : point.x + side * (LOUPE / 2 + 34))) - LOUPE / 2,
    top: above ? point.y - LOUPE - 24 : Math.max(4, point.y - LOUPE / 2),
  };

  return createPortal(
    <div className="dropper" role="dialog" aria-label="Elegir color" style={area}>
      <div
        className="dropper__stage"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          show(e);
        }}
        onPointerMove={(e) => (point || e.pointerType === 'mouse') && show(e)}
        onPointerUp={pick}
        onPointerCancel={() => setPoint(null)}
      >
        {frame && size && (
          <canvas
            ref={canvasRef}
            className="dropper__image"
            width={frame.canvas.width}
            height={frame.canvas.height}
            style={{ ...size, left: (area.width - size.width) / 2, top: (area.height - size.height) / 2 }}
          />
        )}
      </div>
      {!point && <p className="dropper__hint">Toca el color que quieres quitar</p>}
      <div className="dropper__loupe" style={{ width: LOUPE, height: LOUPE, borderColor: point?.color, visibility: loupe ? 'visible' : 'hidden', ...loupe }}>
        <canvas ref={loupeRef} width={LOUPE} height={LOUPE} />
      </div>
      <IconButton className="dropper__close" variant="round" label="Cancelar" icon={<X size={20} />} onClick={onClose} />
    </div>,
    document.body,
  );
}

/** Lugar de la vista previa en la pantalla, sin lo que tapa la hoja de ajustes (celular). */
function previewArea() {
  const r = document.querySelector('.preview')?.getBoundingClientRect();
  if (!r) return { left: 0, top: 0, width: innerWidth, height: innerHeight };
  const sheet = document.querySelector('.sheet--live')?.getBoundingClientRect();
  const right = sheet && sheet.left > r.left ? Math.min(r.right, sheet.left) : r.right;
  return { left: r.left, top: r.top, width: right - r.left, height: r.height };
}
