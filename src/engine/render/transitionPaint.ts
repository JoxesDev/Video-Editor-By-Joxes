// SPDX-License-Identifier: GPL-3.0-or-later
// Dibuja una transición entre dos cuadros ya listos (la usan el compositor y las miniaturas).
import { effectPass, previewEffectPass, type EffectPass } from './effects';
import { ease, transitionDef, type TransitionType } from './transitions';

type Drawable = HTMLCanvasElement | OffscreenCanvas | HTMLImageElement;

/**
 * Deja en `ctx` la mezcla de los cuadros `a` (el que sale) y `b` (el que entra), del tamaño del
 * lienzo. t: avance lineal, 0–1 (cada transición elige cómo suavizarlo).
 */
export function paintTransition(
  ctx: CanvasRenderingContext2D,
  a: Drawable,
  b: Drawable,
  type: TransitionType,
  t: number,
  pass: EffectPass = effectPass(),
): void {
  const { width: W, height: H } = ctx.canvas;
  const p = ease(t);
  if (transitionDef(type)?.glsl && pass.transition(ctx, a, b, type, p, t)) return;
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  switch (type) {
    case 'black':
    case 'white': {
      // A negro: el A se oscurece y el B aparece desde negro. Destello: pasa por blanco.
      if (type === 'black') ctx.drawImage(p < 0.5 ? a : b, 0, 0, W, H);
      else {
        ctx.drawImage(a, 0, 0, W, H);
        ctx.globalAlpha = Math.min(1, Math.max(0, (p - 0.35) / 0.3));
        ctx.drawImage(b, 0, 0, W, H);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = type === 'black' ? '#000' : '#fff';
      ctx.globalAlpha = type === 'black' ? (p < 0.5 ? p * 2 : (1 - p) * 2) : Math.sin(p * Math.PI) * 0.95;
      ctx.fillRect(0, 0, W, H);
      break;
    }
    case 'slide':
      // El clip B empuja al A hacia la izquierda.
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(a, -p * W, 0, W, H);
      ctx.drawImage(b, (1 - p) * W, 0, W, H);
      break;
    case 'wipe': {
      // El clip B se descubre de izquierda a derecha.
      ctx.drawImage(a, 0, 0, W, H);
      const w = Math.round(p * W);
      const sw = (w / W) * b.width;
      if (w > 0 && sw > 0) ctx.drawImage(b, 0, 0, sw, b.height, 0, 0, w, H);
      break;
    }
    case 'zoom': {
      // El clip A se acerca y desaparece sobre el B.
      ctx.drawImage(b, 0, 0, W, H);
      const s = 1 + 0.35 * p;
      ctx.globalAlpha = 1 - p;
      ctx.drawImage(a, (W - W * s) / 2, (H - H * s) / 2, W * s, H * s);
      break;
    }
    default: {
      // Fundido cruzado (y respaldo sin WebGL)
      ctx.drawImage(a, 0, 0, W, H);
      ctx.globalAlpha = p;
      ctx.drawImage(b, 0, 0, W, H);
    }
  }
  ctx.restore();
}

// --- Miniaturas ----------------------------------------------------------------------------------

type Img = CanvasImageSource & { width: number; height: number };
const previewCanvases: HTMLCanvasElement[] = [];

/** Lienzo auxiliar del tamaño pedido con la imagen cubriéndolo (como object-fit: cover). */
function cover(i: 0 | 1, img: Img, w: number, h: number): HTMLCanvasElement {
  const c = (previewCanvases[i] ??= document.createElement('canvas'));
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const s = Math.max(w / img.width, h / img.height);
  c.getContext('2d')!.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s);
  return c;
}

/** Dibuja la transición entre dos imágenes chicas en `ctx` (miniaturas y vistas previas animadas). */
export function drawTransitionPreview(ctx: CanvasRenderingContext2D, a: Img, b: Img, type: TransitionType, progress: number): void {
  const { width: w, height: h } = ctx.canvas;
  paintTransition(ctx, cover(0, a, w, h), cover(1, b, w, h), type, progress, previewEffectPass());
}

let thumbCanvas: HTMLCanvasElement | null = null;

/** Avance de la miniatura: las de cámara un poco antes de la mitad, donde el desenfoque aún deja ver la imagen. */
function thumbProgress(type: TransitionType): number {
  const def = transitionDef(type);
  return def?.thumbAt ?? (def?.category === 'camera' ? 0.4 : 0.5);
}

/** Miniatura de una transición (a mitad de camino, o en su thumbAt) como JPEG en data URL. */
export function transitionThumbnail(a: Img, b: Img, type: TransitionType, width = 160): string {
  thumbCanvas ??= document.createElement('canvas');
  thumbCanvas.width = width;
  thumbCanvas.height = Math.round((width * 9) / 16);
  drawTransitionPreview(thumbCanvas.getContext('2d')!, a, b, type, thumbProgress(type));
  return thumbCanvas.toDataURL('image/jpeg', 0.8);
}
