// SPDX-License-Identifier: GPL-3.0-or-later
// Capas sobre el video (texto, imágenes y videos): tipos, medición y dibujo en un canvas 2D.
// Las posiciones y tamaños son relativos al lienzo, así se ven igual en la vista previa
// y en la exportación a cualquier resolución.

import type { VideoSample } from 'mediabunny';
import {
  animStateAt,
  glyphStateAt,
  glyphsByWord,
  hasAnimation,
  needsGlyphs,
  type GlyphState,
  type OverlayAnimations,
} from './animations';
import { hasChroma, type ChromaKey } from './chroma';
import { NEUTRAL_FILTER, sharedFilterPass, isNeutralFilter, type FilterSettings } from './filters';
import { effectDef, effectPass, type EffectId } from './effects';
import { fontCss, fontWeight, isFontReady, loadFont, type FontId } from './fonts';

export const BLEND_MODES = {
  normal: 'Normal',
  multiply: 'Multiplicar',
  screen: 'Trama',
  overlay: 'Superponer',
  darken: 'Oscurecer',
  lighten: 'Aclarar',
  'color-dodge': 'Sobreexponer',
  'color-burn': 'Subexponer',
  'hard-light': 'Luz fuerte',
  'soft-light': 'Luz suave',
  difference: 'Diferencia',
  exclusion: 'Exclusión',
  hue: 'Tono',
  saturation: 'Saturación',
  color: 'Color',
  luminosity: 'Luminosidad',
} as const;
export type BlendMode = keyof typeof BLEND_MODES;

interface OverlayBase {
  id: string;
  start: number; // segundos en la línea de tiempo
  duration: number;
  x: number; // centro, 0–1 del ancho del lienzo
  y: number; // centro, 0–1 del alto del lienzo
  scale: number; // 1 = tamaño normal
  opacity: number; // 0–1
  /** Modo de fusión con lo que hay debajo (video y otras capas). */
  blend?: BlendMode;
  /** Animaciones de entrada, general (en bucle) y salida. */
  anim?: OverlayAnimations;
  /** Filtro de color (solo imágenes y videos). */
  filter?: FilterSettings | null;
  /** Color que se vuelve transparente (solo imágenes y videos). */
  chroma?: ChromaKey | null;
}

/** Borde de las letras. width: fracción del tamaño de letra. */
export interface TextStroke {
  enabled: boolean;
  color: string;
  width: number;
}

/** Sombra. distance y blur: fracción del tamaño de letra; angle en grados (90 = hacia abajo). */
export interface TextShadow {
  enabled: boolean;
  color: string;
  opacity: number;
  distance: number;
  angle: number;
  blur: number;
}

/** Brillo (resplandor alrededor de las letras). size e intensity: 0–1. */
export interface TextGlow {
  enabled: boolean;
  color: string;
  size: number;
  intensity: number;
}

/** Fondo detrás del texto. radius y padding: fracción del tamaño de letra. */
export interface TextBackground {
  enabled: boolean;
  color: string;
  opacity: number;
  radius: number;
  padding: number;
}

export interface TextOverlay extends OverlayBase {
  kind: 'text';
  text: string;
  font: FontId;
  color: string;
  bold: boolean;
  italic?: boolean;
  align: 'left' | 'center' | 'right';
  stroke: TextStroke;
  shadow: TextShadow;
  glow: TextGlow;
  bg: TextBackground;
  /** Creado por los subtítulos automáticos (se reemplaza al volver a generarlos). */
  subtitle?: boolean;
}

export interface ImageOverlay extends OverlayBase {
  kind: 'image';
  imageId: string;
}

/** Video sobre el video principal (picture-in-picture). */
export interface VideoOverlay extends OverlayBase {
  kind: 'video';
  videoId: string;
  /** Inicio dentro del archivo (segundos): la capa muestra [in, in + duration × speed). */
  in: number;
  /** Velocidad: 1 (o si falta) = normal, 0.5 = cámara lenta, 2 = el doble de rápido. */
  speed?: number;
  /** Al cambiar la velocidad, conservar el tono del sonido (por defecto, sí). */
  keepPitch?: boolean;
  /** Proporción ancho/alto del video (para medir la capa sin tener un cuadro). */
  aspect: number;
  /** Volumen de su sonido: 0 = silencio, 1 = original, hasta 2. */
  volume: number;
}

/**
 * Efecto de video (sacudida, glitch, VHS…): no se dibuja como un objeto, transforma todo lo que
 * hay debajo (el video y las demás capas) mientras dura. x, y, scale y opacity no se usan.
 */
export interface EffectOverlay extends OverlayBase {
  kind: 'effect';
  effect: EffectId;
  /** Intensidad, 0–1. */
  intensity: number;
  /** Velocidad de la animación del efecto (1 = normal). */
  speed: number;
}

export type CompositionOverlay = TextOverlay | ImageOverlay | VideoOverlay | EffectOverlay;
export type ImageResolver = (imageId: string) => CanvasImageSource & { width: number; height: number } | undefined;
/** Cuadro actual de una capa de video, por id de capa (decodificado o ya copiado a un lienzo). */
export type VideoFrame = VideoSample | (CanvasImageSource & { width: number; height: number });
export type VideoFrameResolver = (overlayId: string) => VideoFrame | undefined;

/** Instante de la línea de tiempo → tiempo dentro del archivo de una capa de video. */
export const videoOverlayTime = (o: VideoOverlay, t: number) => o.in + Math.max(0, t - o.start) * (o.speed ?? 1);

/** Dónde termina, dentro del archivo, lo que muestra una capa de video. */
export const videoOverlayOut = (o: VideoOverlay) => o.in + o.duration * (o.speed ?? 1);

/** Tamaño de letra con scale = 1: 8 % del lado corto del lienzo (el alto, en horizontal). */
const TEXT_BASE = 0.08;
/** Ancho de una imagen con scale = 1: 30 % del ancho del lienzo. */
const IMAGE_BASE = 0.3;
/** Ancho de un video con scale = 1: 50 % del ancho del lienzo. */
const VIDEO_BASE = 0.5;
/** Ancho máximo de una línea de subtítulos, en fracción del ancho del lienzo. */
const SUBTITLE_MAX_WIDTH = 0.92;

/**
 * scale con el que una imagen o un video (de proporción `media`) cubre todo un lienzo de
 * proporción `canvas`. Lleva un margen mínimo para que el redondeo a píxeles no deje un borde.
 */
export const coverScale = (kind: 'image' | 'video', media: number, canvas: number): number =>
  (Math.max(1, media / canvas) / (kind === 'image' ? IMAGE_BASE : VIDEO_BASE)) * 1.004;

/** Lo mismo, pero para que se vea completa dentro del lienzo (con bandas). */
export const containScale = (kind: 'image' | 'video', media: number, canvas: number): number =>
  Math.min(1, media / canvas) / (kind === 'image' ? IMAGE_BASE : VIDEO_BASE);

/** Unidad de los textos y sus movimientos: el lado corto, para que se vean igual en vertical. */
const unit = (W: number, H: number) => Math.min(W, H);

const isSample = (f: VideoFrame): f is VideoSample => 'drawWithFit' in f;

export interface OverlayBox {
  cx: number;
  cy: number;
  width: number;
  height: number;
}

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const fontString = (o: TextOverlay, px: number) =>
  `${o.italic ? 'italic ' : ''}${fontWeight(o.font, o.bold)} ${px}px ${fontCss(o.font)}`;

/** Parte por palabras las líneas que no caben en `max` px. */
function wrapLines(ctx: Ctx2D, lines: string[], max: number): string[] {
  return lines.flatMap((line) => {
    if (ctx.measureText(line).width <= max) return [line];
    const out: string[] = [];
    let current = '';
    for (const word of line.split(' ')) {
      const next = current ? `${current} ${word}` : word;
      if (current && ctx.measureText(next).width > max) {
        out.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    out.push(current);
    return out;
  });
}

function textMetrics(ctx: Ctx2D, o: TextOverlay, W: number, H: number) {
  const fontPx = Math.max(4, o.scale * TEXT_BASE * unit(W, H));
  ctx.font = fontString(o, fontPx);
  let lines = (o.text || ' ').split('\n');
  // Los subtítulos se acomodan solos al ancho (en vertical, una frase ocupa dos o tres líneas).
  if (o.subtitle) lines = wrapLines(ctx, lines, W * SUBTITLE_MAX_WIDTH);
  const textWidth = Math.max(...lines.map((l) => ctx.measureText(l || ' ').width));
  const lineHeight = fontPx * 1.2;
  const pad = o.bg.enabled ? fontPx * o.bg.padding : fontPx * 0.1;
  return { fontPx, lines, textWidth, lineHeight, pad, width: textWidth + pad * 2, height: lines.length * lineHeight + pad * 2 };
}

/** Caja que ocupa la capa en el lienzo (en px del lienzo), sin animación. */
export function measureOverlay(ctx: Ctx2D, o: CompositionOverlay, W: number, H: number, getImage?: ImageResolver): OverlayBox {
  const cx = o.x * W;
  const cy = o.y * H;
  if (o.kind === 'effect') return { cx: W / 2, cy: H / 2, width: W, height: H };
  if (o.kind === 'text') {
    const m = textMetrics(ctx, o, W, H);
    return { cx, cy, width: m.width, height: m.height };
  }
  if (o.kind === 'video') {
    const width = o.scale * VIDEO_BASE * W;
    return { cx, cy, width, height: width / (o.aspect || 16 / 9) };
  }
  const img = getImage?.(o.imageId);
  const width = o.scale * IMAGE_BASE * W;
  const height = img ? (width * img.height) / img.width : width;
  return { cx, cy, width, height };
}

/**
 * La capa cambia con el tiempo (hay que redibujarla aunque el video principal no cambie):
 * tiene animación o es un video.
 */
export const isAnimated = (o: CompositionOverlay): boolean =>
  o.kind === 'effect' ? !!effectDef(o.effect)?.animated : o.kind === 'video' || hasAnimation(o.anim);

/**
 * Dibuja una capa. t es el instante de la línea de tiempo (para las animaciones); sin t se
 * dibuja quieta.
 */
export function drawOverlay(
  ctx: Ctx2D,
  o: CompositionOverlay,
  W: number,
  H: number,
  getImage?: ImageResolver,
  t?: number,
  getVideoFrame?: VideoFrameResolver,
): void {
  if (o.kind === 'effect') {
    if (typeof document === 'undefined') return;
    const local = Math.max(0, (t ?? o.start) - o.start);
    effectPass().apply(ctx, { effect: o.effect, intensity: o.intensity, speed: o.speed, local, duration: o.duration });
    return;
  }
  ctx.save();
  try {
    const a = t === undefined ? null : animStateAt(o.anim, o.start, o.duration, t, o.kind === 'text');
    const alpha = Math.max(0, Math.min(1, o.opacity * (a?.alpha ?? 1)));
    if (alpha <= 0.001) return;
    ctx.globalAlpha = alpha;
    ctx.globalCompositeOperation = !o.blend || o.blend === 'normal' ? 'source-over' : o.blend;
    if (a && (a.dx || a.dy || a.scale !== 1 || a.sx !== 1 || a.sy !== 1 || a.rotate)) {
      const cx = o.x * W;
      const cy = o.y * H;
      ctx.translate(cx + a.dx * unit(W, H), cy + a.dy * unit(W, H));
      if (a.rotate) ctx.rotate(a.rotate);
      if (a.scale !== 1 || a.sx !== 1 || a.sy !== 1) ctx.scale(a.scale * a.sx, a.scale * a.sy);
      ctx.translate(-cx, -cy);
    }
    if (o.kind === 'image') {
      const img = getImage?.(o.imageId);
      if (img && img.width > 0) {
        const box = measureOverlay(ctx, o, W, H, getImage);
        drawLayer(ctx, o, box, (c, x, y, w, h) => c.drawImage(img, x, y, w, h));
      }
    } else if (o.kind === 'video') {
      const frame = getVideoFrame?.(o.id);
      if (frame) {
        const box = measureOverlay(ctx, o, W, H);
        drawLayer(ctx, o, box, (c, x, y, w, h) => {
          if (isSample(frame)) frame.draw(c, x, y, w, h); // respeta la rotación
          else if (frame.width > 0) c.drawImage(frame, x, y, w, h);
        });
      }
    } else {
      drawText(ctx, o, W, H, a?.chars ?? 1, t);
    }
  } catch (err) {
    // Una capa que falla no debe impedir que se dibujen las demás ni el video.
    console.warn('No se pudo dibujar una capa', err);
  } finally {
    ctx.restore();
  }
}

type DrawFn = (ctx: Ctx2D, x: number, y: number, w: number, h: number) => void;

/**
 * Lado mayor del lienzo auxiliar de los filtros de capa (cuida la memoria del iPhone): 960 en la
 * vista previa; al exportar en grande sigue al video, para que la capa no pierda nitidez.
 */
const LAYER_FILTER_MIN = 960;
const LAYER_FILTER_MAX = 1920;
let layerCanvas: HTMLCanvasElement | null = null;

/**
 * Dibuja una imagen o un cuadro de video de una capa. Con filtro o chroma key, se dibuja primero en un lienzo
 * auxiliar chico (uno solo, reutilizado), se filtra con WebGL y se pega con la transformación,
 * opacidad y modo de combinación de la capa.
 */
function drawLayer(ctx: Ctx2D, { filter, chroma }: OverlayBase, box: OverlayBox, draw: DrawFn): void {
  const x = box.cx - box.width / 2;
  const y = box.cy - box.height / 2;
  if ((isNeutralFilter(filter) && !hasChroma(chroma)) || typeof document === 'undefined') {
    draw(ctx, x, y, box.width, box.height);
    return;
  }
  const max = Math.min(LAYER_FILTER_MAX, Math.max(LAYER_FILTER_MIN, ctx.canvas.width, ctx.canvas.height));
  const k = Math.min(1, max / Math.max(box.width, box.height));
  const w = Math.max(2, Math.round(box.width * k));
  const h = Math.max(2, Math.round(box.height * k));
  layerCanvas ??= document.createElement('canvas');
  if (layerCanvas.width !== w || layerCanvas.height !== h) {
    layerCanvas.width = w;
    layerCanvas.height = h;
  }
  const c = layerCanvas.getContext('2d')!;
  c.clearRect(0, 0, w, h);
  draw(c, 0, 0, w, h);
  sharedFilterPass('layer').apply(c, filter ?? NEUTRAL_FILTER, 0, 0, w, h, chroma); // sin WebGL queda sin filtro
  ctx.drawImage(layerCanvas, x, y, box.width, box.height);
}

function hexToRgba(hex: string, alpha: number): string {
  const n = parseInt(hex.replace('#', '').padEnd(6, '0').slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Recorta las líneas a los primeros caracteres visibles (máquina de escribir). */
function visibleLines(lines: string[], chars: number): string[] {
  if (chars >= 1) return lines;
  const total = lines.reduce((n, l) => n + [...l].length, 0);
  let left = Math.floor(total * chars);
  return lines.map((l) => {
    const cs = [...l];
    const shown = cs.slice(0, Math.max(0, left)).join('');
    left -= cs.length;
    return shown;
  });
}

// --- Letra por letra ----------------------------------------------------------------------------

/** Una letra (o palabra) ya ubicada: centro relativo al inicio de su línea. */
interface GlyphLayout {
  text: string;
  /** Centro desde el borde izquierdo de la línea (px). */
  cx: number;
  line: number;
  /** Índice entre las letras (o palabras) visibles y palabra a la que pertenece. */
  index: number;
  word: number;
}

interface TextLayout {
  glyphs: GlyphLayout[];
  lineWidths: number[];
  count: number;
  words: number;
}

const segmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new (Intl as unknown as { Segmenter: new (l?: string, o?: object) => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter(undefined, { granularity: 'grapheme' })
    : null;
const graphemes = (s: string): string[] => (segmenter ? Array.from(segmenter.segment(s), (x) => x.segment) : [...s]);

/** Ubicaciones medidas (las últimas 24): medir letra por letra en cada cuadro sería caro. */
const layoutCache = new Map<string, TextLayout>();

function glyphLayout(ctx: Ctx2D, lines: string[], font: string, byWord: boolean): TextLayout {
  const key = `${font}|${byWord ? 'w' : 'l'}|${lines.join('\n')}`;
  const hit = layoutCache.get(key);
  if (hit) return hit;
  const glyphs: GlyphLayout[] = [];
  const lineWidths: number[] = [];
  let index = 0;
  let word = 0;
  lines.forEach((line, li) => {
    lineWidths.push(ctx.measureText(line).width);
    const parts = byWord ? line.split(/(\s+)/) : graphemes(line);
    let pos = 0;
    let inWord = false;
    for (const part of parts) {
      const before = ctx.measureText(line.slice(0, pos)).width;
      pos += part.length;
      if (!part.trim()) {
        if (inWord) word++;
        inWord = false;
        continue;
      }
      inWord = true;
      const after = ctx.measureText(line.slice(0, pos)).width;
      glyphs.push({ text: part, cx: (before + after) / 2, line: li, index: index++, word });
      if (byWord) {
        word++;
        inWord = false;
      }
    }
    if (inWord) word++;
  });
  const layout = { glyphs, lineWidths, count: index, words: Math.max(1, word) };
  if (layoutCache.size >= 24) layoutCache.delete(layoutCache.keys().next().value!);
  layoutCache.set(key, layout);
  return layout;
}

/** Un trozo de texto para dibujar: una línea entera o una letra (o palabra) con su animación. */
interface Piece {
  text: string;
  x: number;
  y: number;
  align: CanvasTextAlign;
  g?: GlyphState;
}

/**
 * Dibuja el texto directo en el lienzo, en cada cuadro, por capas: fondo, brillo, sombra, borde
 * y relleno. El brillo se hace con trazos anchos semitransparentes y la sombra es una copia
 * desplazada; solo se usa shadowBlur (lento en Safari) si se pide una sombra difuminada.
 * No se guarda en caché a propósito: en iPhone, con poca memoria, el sistema puede borrar el
 * contenido de los lienzos que no están en pantalla y el texto aparecería en blanco.
 *
 * Con animaciones por letra (o por palabra) cada una se dibuja por separado con su propio
 * movimiento; las capas (brillo, sombra, borde, relleno) se siguen dibujando en orden para que
 * el brillo de una letra no tape a la de al lado.
 */
function drawText(ctx: Ctx2D, o: TextOverlay, W: number, H: number, chars: number, t?: number): void {
  if (!isFontReady(o.font)) void loadFont(o.font); // mientras tanto, la fuente de respaldo
  const m = textMetrics(ctx, o, W, H);
  const left = o.x * W - m.width / 2;
  const top = o.y * H - m.height / 2;
  const alpha = ctx.globalAlpha;

  if (o.bg.enabled) {
    ctx.fillStyle = hexToRgba(o.bg.color, o.bg.opacity);
    ctx.beginPath();
    ctx.roundRect(left, top, m.width, m.height, Math.min(m.height / 2, m.fontPx * o.bg.radius));
    ctx.fill();
  }

  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const x = o.align === 'left' ? left + m.pad : o.align === 'right' ? left + m.width - m.pad : left + m.width / 2;
  const lineY = (i: number) => top + m.pad + m.lineHeight * (i + 0.5);
  const strokeW = o.stroke.enabled ? Math.max(0.5, m.fontPx * o.stroke.width) : 0;

  const pieces: Piece[] = [];
  const anim = o.anim;
  if (t !== undefined && anim && needsGlyphs(anim, o.start, o.duration, t)) {
    // Por palabra solo si todo lo que se anima por partes es por palabra.
    const glyphLoop = !!anim.loop?.type.startsWith('glyph-');
    const types = [anim.in?.type, anim.out?.type].filter((x) => x?.startsWith('letters-') || x?.startsWith('words-'));
    const byWord = !glyphLoop && types.length > 0 && types.every((x) => glyphsByWord(x));
    // La fuente lista o no cambia las medidas: va en la clave.
    const layout = glyphLayout(ctx, m.lines, `${ctx.font}|${isFontReady(o.font) ? 1 : 0}`, byWord);
    const visible = chars >= 1 ? Infinity : Math.floor(layout.count * chars);
    for (const gl of layout.glyphs) {
      if (gl.index >= visible) break;
      const lw = layout.lineWidths[gl.line];
      const x0 = o.align === 'left' ? x : o.align === 'right' ? x - lw : x - lw / 2;
      const g = byWord
        ? glyphStateAt(anim, o.start, o.duration, t, gl.word, layout.words)
        : glyphStateAt(anim, o.start, o.duration, t, gl.index, layout.count, gl.word, layout.words);
      if (g.alpha <= 0.003) continue;
      pieces.push({ text: gl.text, x: x0 + gl.cx, y: lineY(gl.line), align: 'center', g });
    }
  } else {
    visibleLines(m.lines, chars).forEach((line, i) => {
      if (line) pieces.push({ text: line, x, y: lineY(i), align: o.align });
    });
  }

  /** Dibuja cada trozo con fn(texto, x, y); las letras animadas con su propio movimiento. */
  const each = (fn: (text: string, x: number, y: number, g?: GlyphState) => void) => {
    for (const p of pieces) {
      ctx.textAlign = p.align;
      const g = p.g;
      if (!g) {
        fn(p.text, p.x, p.y);
        continue;
      }
      ctx.save();
      ctx.translate(p.x + g.dx * m.fontPx, p.y + g.dy * m.fontPx);
      if (g.rotate) ctx.rotate(g.rotate);
      if (g.scale !== 1 || g.sx !== 1 || g.sy !== 1) ctx.scale(g.scale * g.sx, g.scale * g.sy);
      ctx.globalAlpha *= Math.min(1, g.alpha);
      fn(p.text, 0, 0, g);
      ctx.restore();
    }
  };

  if (o.glow.enabled && o.glow.intensity > 0) {
    // Tres trazos cada vez más finos: el centro queda más intenso y se desvanece hacia afuera.
    ctx.strokeStyle = o.glow.color;
    ctx.globalAlpha = alpha * Math.min(1, o.glow.intensity * 0.45);
    for (const k of [1, 0.6, 0.3]) {
      ctx.lineWidth = strokeW + m.fontPx * (0.08 + o.glow.size * 0.6) * k;
      each((text, x, y) => ctx.strokeText(text, x, y));
    }
    ctx.globalAlpha = alpha;
  }

  // Destello de las letras que se encienden («Letras brillan»): del color del texto.
  if (pieces.some((p) => p.g && p.g.glow > 0.01)) {
    ctx.strokeStyle = o.color;
    for (const k of [1, 0.6, 0.3]) {
      ctx.lineWidth = strokeW + m.fontPx * 0.5 * k;
      each((text, x, y, g) => {
        if (!g || g.glow <= 0.01) return;
        ctx.globalAlpha *= g.glow * 0.16;
        ctx.strokeText(text, x, y);
      });
    }
    ctx.globalAlpha = alpha;
  }

  if (o.shadow.enabled && o.shadow.opacity > 0) {
    const rad = (o.shadow.angle * Math.PI) / 180;
    const dist = m.fontPx * o.shadow.distance;
    const sx = Math.cos(rad) * dist;
    const sy = Math.sin(rad) * dist;
    const color = hexToRgba(o.shadow.color, o.shadow.opacity);
    if (o.shadow.blur > 0.01) {
      // Sombra difuminada: el texto se dibuja fuera del lienzo y solo cae su sombra.
      ctx.shadowColor = color;
      ctx.fillStyle = '#000';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = strokeW;
      each((text, x, y) => {
        const tr = ctx.getTransform();
        const k = Math.max(0.01, Math.hypot(tr.a, tr.b));
        // Lejos en pantalla aunque la capa esté achicada por una animación.
        const far = (W + H + m.width * 2) / k;
        ctx.shadowBlur = m.fontPx * o.shadow.blur * 0.5 * k;
        ctx.shadowOffsetX = sx * tr.a + sy * tr.c + far * tr.a;
        ctx.shadowOffsetY = sx * tr.b + sy * tr.d + far * tr.b;
        if (strokeW) ctx.strokeText(text, x - far, y);
        ctx.fillText(text, x - far, y);
      });
      ctx.shadowColor = 'transparent';
      ctx.shadowBlur = 0;
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = 0;
    } else {
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.lineWidth = strokeW;
      each((text, x, y) => {
        if (strokeW) ctx.strokeText(text, x + sx, y + sy);
        ctx.fillText(text, x + sx, y + sy);
      });
    }
  }

  if (strokeW) {
    ctx.lineWidth = strokeW;
    ctx.strokeStyle = o.stroke.color;
    each((text, x, y) => ctx.strokeText(text, x, y));
  }
  ctx.fillStyle = o.color;
  each((text, x, y, g) => {
    if (g?.hue != null) {
      ctx.fillStyle = `hsl(${g.hue.toFixed(0)},95%,62%)`;
      ctx.fillText(text, x, y);
      ctx.fillStyle = o.color;
    } else ctx.fillText(text, x, y);
  });
}

/** Capas visibles en el instante t, en orden de dibujo (las últimas quedan encima). */
export function overlaysAt(overlays: CompositionOverlay[], t: number): CompositionOverlay[] {
  const visible = overlays.filter((o) => t >= o.start && t < o.start + o.duration);
  // Los efectos van al final: se aplican sobre todo lo demás (video, textos, imágenes).
  if (!visible.some((o) => o.kind === 'effect')) return visible;
  return [...visible.filter((o) => o.kind !== 'effect'), ...visible.filter((o) => o.kind === 'effect')];
}
