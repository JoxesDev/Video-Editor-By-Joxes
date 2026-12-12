// SPDX-License-Identifier: GPL-3.0-or-later
// Capas sobre el video (texto e imágenes): tipos, medición y dibujo en un canvas 2D.
// Las posiciones y tamaños son relativos al lienzo, así se ven igual en la vista previa
// y en la exportación a cualquier resolución.

export const FONTS = {
  sans: { label: 'Moderna', css: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
  serif: { label: 'Clásica', css: 'Georgia, "Times New Roman", serif' },
  impact: { label: 'Impacto', css: 'Impact, "Arial Black", "Helvetica Neue", sans-serif' },
  mono: { label: 'Máquina', css: '"Courier New", ui-monospace, monospace' },
  hand: { label: 'A mano', css: '"Marker Felt", "Comic Sans MS", "Bradley Hand", cursive' },
} as const;
export type FontId = keyof typeof FONTS;

interface OverlayBase {
  id: string;
  start: number; // segundos en la línea de tiempo
  duration: number;
  x: number; // centro, 0–1 del ancho del lienzo
  y: number; // centro, 0–1 del alto del lienzo
  scale: number; // 1 = tamaño normal
  opacity: number; // 0–1
}

export interface TextOverlay extends OverlayBase {
  kind: 'text';
  text: string;
  font: FontId;
  color: string;
  bold: boolean;
  outline: boolean;
  background: boolean;
  align: 'left' | 'center' | 'right';
  /** Creado por los subtítulos automáticos (se reemplaza al volver a generarlos). */
  subtitle?: boolean;
}

export interface ImageOverlay extends OverlayBase {
  kind: 'image';
  imageId: string;
}

export type CompositionOverlay = TextOverlay | ImageOverlay;
export type ImageResolver = (imageId: string) => CanvasImageSource & { width: number; height: number } | undefined;

/** Tamaño de letra con scale = 1: 8 % del alto del lienzo. */
const TEXT_BASE = 0.08;
/** Ancho de una imagen con scale = 1: 30 % del ancho del lienzo. */
const IMAGE_BASE = 0.3;

export interface OverlayBox {
  cx: number;
  cy: number;
  width: number;
  height: number;
}

const fontString = (o: TextOverlay, px: number) => `${o.bold ? 700 : 500} ${px}px ${FONTS[o.font].css}`;

function textMetrics(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, o: TextOverlay, H: number) {
  const fontPx = Math.max(4, o.scale * TEXT_BASE * H);
  ctx.font = fontString(o, fontPx);
  const lines = (o.text || ' ').split('\n');
  const textWidth = Math.max(...lines.map((l) => ctx.measureText(l || ' ').width));
  const lineHeight = fontPx * 1.2;
  const pad = o.background ? fontPx * 0.35 : fontPx * 0.1;
  return { fontPx, lines, textWidth, lineHeight, pad, width: textWidth + pad * 2, height: lines.length * lineHeight + pad * 2 };
}

/** Caja que ocupa la capa en el lienzo (en px del lienzo). */
export function measureOverlay(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  o: CompositionOverlay,
  W: number,
  H: number,
  getImage?: ImageResolver,
): OverlayBox {
  const cx = o.x * W;
  const cy = o.y * H;
  if (o.kind === 'text') {
    const m = textMetrics(ctx, o, H);
    return { cx, cy, width: m.width, height: m.height };
  }
  const img = getImage?.(o.imageId);
  const width = o.scale * IMAGE_BASE * W;
  const height = img ? (width * img.height) / img.width : width;
  return { cx, cy, width, height };
}

/** Color de contorno que contrasta con el color del texto. */
function contrastOf(hex: string): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const lum = 0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return lum > 140 ? '#000' : '#fff';
}

export function drawOverlay(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  o: CompositionOverlay,
  W: number,
  H: number,
  getImage?: ImageResolver,
): void {
  ctx.save();
  try {
    ctx.globalAlpha = Math.max(0, Math.min(1, o.opacity));
    if (o.kind === 'image') {
      const img = getImage?.(o.imageId);
      if (img && img.width > 0) {
        const box = measureOverlay(ctx, o, W, H, getImage);
        ctx.drawImage(img, box.cx - box.width / 2, box.cy - box.height / 2, box.width, box.height);
      }
    } else {
      drawText(ctx, o, W, H);
    }
  } catch (err) {
    // Una capa que falla no debe impedir que se dibujen las demás ni el video.
    console.warn('No se pudo dibujar una capa', err);
  } finally {
    ctx.restore();
  }
}

/**
 * Dibuja el texto directo en el lienzo, en cada cuadro. Se evita la sombra difuminada
 * (shadowBlur), que es muy lenta en Safari: la sombra es una copia oscura desplazada.
 * No se guarda en caché a propósito: en iPhone, con poca memoria, el sistema puede borrar el
 * contenido de los lienzos que no están en pantalla y el texto aparecería en blanco.
 */
function drawText(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  o: TextOverlay,
  W: number,
  H: number,
): void {
  const m = textMetrics(ctx, o, H);
  const left = o.x * W - m.width / 2;
  const top = o.y * H - m.height / 2;

  if (o.background) {
    ctx.fillStyle = contrastOf(o.color) === '#000' ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.roundRect(left, top, m.width, m.height, m.fontPx * 0.25);
    ctx.fill();
  }

  ctx.textBaseline = 'middle';
  ctx.textAlign = o.align;
  const x = o.align === 'left' ? left + m.pad : o.align === 'right' ? left + m.width - m.pad : left + m.width / 2;
  const lineY = (i: number) => top + m.pad + m.lineHeight * (i + 0.5);

  if (o.outline) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = m.fontPx * 0.14;
    ctx.strokeStyle = contrastOf(o.color);
    m.lines.forEach((line, i) => ctx.strokeText(line, x, lineY(i)));
  } else if (!o.background) {
    // Sombra simple para que el texto se lea sobre cualquier imagen
    const offset = Math.max(1, m.fontPx * 0.05);
    const alpha = ctx.globalAlpha;
    ctx.globalAlpha = alpha * 0.55;
    ctx.fillStyle = '#000';
    m.lines.forEach((line, i) => ctx.fillText(line, x + offset * 0.5, lineY(i) + offset));
    ctx.globalAlpha = alpha;
  }
  ctx.fillStyle = o.color;
  m.lines.forEach((line, i) => ctx.fillText(line, x, lineY(i)));
}

/** Capas visibles en el instante t, en orden de dibujo (las últimas quedan encima). */
export function overlaysAt(overlays: CompositionOverlay[], t: number): CompositionOverlay[] {
  return overlays.filter((o) => t >= o.start && t < o.start + o.duration);
}
