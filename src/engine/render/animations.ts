// SPDX-License-Identifier: GPL-3.0-or-later
// Animaciones de las capas: entrada, general (en bucle) y salida.
// Son funciones puras del tiempo: la vista previa y la exportación calculan exactamente lo
// mismo para un instante dado, sin guardar estado entre cuadros.

/**
 * Entradas y salidas. Los identificadores se guardan en el proyecto: no cambiar los existentes.
 * Las que empiezan con «letters-» o «words-» animan cada letra o palabra por separado (solo
 * textos; en una imagen se ven como «Aparecer»).
 */
export const ANIM_IN_OUT = {
  fade: 'Aparecer',
  'slide-up': 'Subir',
  'slide-down': 'Bajar',
  'slide-left': 'A la izquierda',
  'slide-right': 'A la derecha',
  'zoom-in': 'Acercar',
  'zoom-out': 'Alejar',
  pop: 'Rebote',
  drop: 'Caer',
  spin: 'Girar',
  typewriter: 'Máquina de escribir',
  elastic: 'Elástico',
  'zoom-spin': 'Remolino',
  'flip-x': 'Voltear',
  'flip-y': 'Voltear arriba',
  stretch: 'Estirar',
  squash: 'Aplastar',
  swing: 'Columpio',
  flicker: 'Parpadeo',
  'shake-in': 'Sacudir',
  roll: 'Rodar',
  'jump-in': 'Saltar',
  'letters-fade': 'Letra por letra',
  'letters-up': 'Letras suben',
  'letters-down': 'Letras caen',
  'letters-pop': 'Letras rebote',
  'letters-zoom': 'Letras zoom',
  'letters-spin': 'Letras giran',
  'letters-flip': 'Letras voltean',
  'letters-slide': 'Letras deslizan',
  'letters-random': 'Letras al azar',
  'letters-wave': 'Letras ola',
  'letters-blur': 'Letras brillan',
  'words-fade': 'Palabra por palabra',
  'words-up': 'Palabras suben',
  'words-pop': 'Palabras rebote',
  'words-slide': 'Palabras deslizan',
} as const;
export type AnimInOutType = keyof typeof ANIM_IN_OUT;

/** Animaciones generales (en bucle). «glyph-» animan cada letra (solo textos). */
export const ANIM_LOOP = {
  pulse: 'Latido',
  float: 'Flotar',
  sway: 'Balanceo',
  blink: 'Parpadeo',
  shake: 'Temblor',
  spin: 'Girar',
  heartbeat: 'Corazón',
  jelly: 'Gelatina',
  bounce: 'Rebotar',
  breathe: 'Respirar',
  glitch: 'Glitch',
  pendulum: 'Péndulo',
  'glyph-wave': 'Ola',
  'glyph-jump': 'Saltitos',
  'glyph-rainbow': 'Arcoíris',
  'glyph-jelly': 'Letras gelatina',
  'glyph-flicker': 'Luces',
  'glyph-shake': 'Nervioso',
  'glyph-swing': 'Letras péndulo',
} as const;
export type AnimLoopType = keyof typeof ANIM_LOOP;

export type AnimCategory = 'basic' | 'motion' | 'fun' | 'letters';
export const ANIM_CATEGORIES: { id: AnimCategory; label: string }[] = [
  { id: 'basic', label: 'Básicas' },
  { id: 'motion', label: 'Movimiento' },
  { id: 'fun', label: 'Divertidas' },
  { id: 'letters', label: 'Letras' },
];

const IN_OUT_CATEGORY: Record<AnimInOutType, AnimCategory> = {
  fade: 'basic',
  'zoom-in': 'basic',
  'zoom-out': 'basic',
  flicker: 'basic',
  'flip-x': 'basic',
  'flip-y': 'basic',
  'slide-up': 'motion',
  'slide-down': 'motion',
  'slide-left': 'motion',
  'slide-right': 'motion',
  roll: 'motion',
  spin: 'motion',
  'zoom-spin': 'motion',
  pop: 'fun',
  drop: 'fun',
  elastic: 'fun',
  stretch: 'fun',
  squash: 'fun',
  swing: 'fun',
  'shake-in': 'fun',
  'jump-in': 'fun',
  typewriter: 'letters',
  'letters-fade': 'letters',
  'letters-up': 'letters',
  'letters-down': 'letters',
  'letters-pop': 'letters',
  'letters-zoom': 'letters',
  'letters-spin': 'letters',
  'letters-flip': 'letters',
  'letters-slide': 'letters',
  'letters-random': 'letters',
  'letters-wave': 'letters',
  'letters-blur': 'letters',
  'words-fade': 'letters',
  'words-up': 'letters',
  'words-pop': 'letters',
  'words-slide': 'letters',
};

const LOOP_CATEGORY: Record<AnimLoopType, AnimCategory> = {
  pulse: 'basic',
  blink: 'basic',
  breathe: 'basic',
  float: 'motion',
  sway: 'motion',
  spin: 'motion',
  pendulum: 'motion',
  shake: 'fun',
  heartbeat: 'fun',
  jelly: 'fun',
  bounce: 'fun',
  glitch: 'fun',
  'glyph-wave': 'letters',
  'glyph-jump': 'letters',
  'glyph-rainbow': 'letters',
  'glyph-jelly': 'letters',
  'glyph-flicker': 'letters',
  'glyph-shake': 'letters',
  'glyph-swing': 'letters',
};

/** Solo para textos (letra por letra, palabra por palabra o máquina de escribir). */
export const isTextOnlyAnim = (type: string): boolean =>
  type === 'typewriter' || type.startsWith('letters-') || type.startsWith('words-') || type.startsWith('glyph-');

/** Lista de animaciones de un tipo (entrada/salida o bucle) para la galería. */
export function animCatalog(slot: 'in' | 'out' | 'loop', text: boolean): { id: string; label: string; category: AnimCategory }[] {
  const names: Record<string, string> = slot === 'loop' ? ANIM_LOOP : ANIM_IN_OUT;
  const cats: Record<string, AnimCategory> = slot === 'loop' ? LOOP_CATEGORY : IN_OUT_CATEGORY;
  return Object.keys(names)
    .filter((id) => text || !isTextOnlyAnim(id))
    .map((id) => ({ id, label: names[id], category: cats[id] }));
}

export interface OverlayAnim<T extends string> {
  type: T;
  /** Entrada/salida: lo que dura (s). Bucle: lo que dura una vuelta (s). */
  duration: number;
}

export interface OverlayAnimations {
  in?: OverlayAnim<AnimInOutType> | null;
  loop?: OverlayAnim<AnimLoopType> | null;
  out?: OverlayAnim<AnimInOutType> | null;
}

export const DEFAULT_IN_OUT_DURATION = 0.5;
export const DEFAULT_LOOP_DURATION = 1.2;

/** Cómo se ve la capa en un instante. dx/dy en fracción del lado corto del lienzo, rotate en radianes. */
export interface AnimState {
  alpha: number;
  dx: number;
  dy: number;
  scale: number;
  /** Estiramiento horizontal y vertical (además de scale). */
  sx: number;
  sy: number;
  rotate: number;
  /** Fracción del texto visible (máquina de escribir). */
  chars: number;
}

export const IDENTITY: AnimState = { alpha: 1, dx: 0, dy: 0, scale: 1, sx: 1, sy: 1, rotate: 0, chars: 1 };

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (p: number) => 1 - (1 - p) ** 3;
const backOut = (p: number) => {
  const c = 1.9;
  return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2;
};
const bounceOut = (p: number) => {
  const n = 7.5625;
  const d = 2.75;
  if (p < 1 / d) return n * p * p;
  if (p < 2 / d) return n * (p -= 1.5 / d) * p + 0.75;
  if (p < 2.5 / d) return n * (p -= 2.25 / d) * p + 0.9375;
  return n * (p -= 2.625 / d) * p + 0.984375;
};
const elasticOut = (p: number) =>
  p <= 0 ? 0 : p >= 1 ? 1 : 2 ** (-10 * p) * Math.sin(((p * 10 - 0.75) * 2 * Math.PI) / 3) + 1;
/** Número «al azar» fijo para cada n (igual en la vista previa y la exportación). */
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const tiny = (v: number) => Math.max(0.01, v);

/**
 * Aplica una entrada o salida. p: 0 = capa oculta, 1 = en su lugar (en la salida p va de 1 a 0).
 * dir: +1 entrada, −1 salida (los desplazamientos siguen la dirección del nombre).
 */
function applyInOut(s: AnimState, type: AnimInOutType, p: number, dir: 1 | -1, text: boolean): void {
  const v = easeOut(p);
  const hidden = 1 - v;
  switch (type) {
    case 'fade':
      s.alpha *= v;
      break;
    case 'slide-up':
      s.dy += dir * hidden * 0.25;
      s.alpha *= v;
      break;
    case 'slide-down':
      s.dy -= dir * hidden * 0.25;
      s.alpha *= v;
      break;
    case 'slide-left':
      s.dx += dir * hidden * 0.4;
      s.alpha *= v;
      break;
    case 'slide-right':
      s.dx -= dir * hidden * 0.4;
      s.alpha *= v;
      break;
    case 'zoom-in':
      // Entra creciendo desde cero; sale creciendo mientras se desvanece.
      s.scale *= dir > 0 ? tiny(v) : 1 + hidden * 0.8;
      s.alpha *= v;
      break;
    case 'zoom-out':
      // Entra achicándose desde grande; sale achicándose hasta desaparecer.
      s.scale *= dir > 0 ? 1 + hidden * 0.8 : tiny(v);
      s.alpha *= v;
      break;
    case 'pop':
      s.scale *= tiny(backOut(p));
      s.alpha *= clamp01(p * 3);
      break;
    case 'drop':
      if (dir > 0) s.dy -= (1 - bounceOut(p)) * 0.35;
      else {
        s.dy += hidden * 0.5;
        s.alpha *= v;
      }
      break;
    case 'spin':
      s.rotate += dir * hidden * Math.PI;
      s.scale *= 0.3 + 0.7 * v;
      s.alpha *= v;
      break;
    case 'typewriter':
      if (text) s.chars *= p;
      else s.alpha *= v;
      break;
    case 'elastic':
      s.scale *= tiny(elasticOut(p));
      s.alpha *= clamp01(p * 4);
      break;
    case 'zoom-spin':
      s.rotate -= dir * hidden * Math.PI * 2;
      s.scale *= tiny(v);
      s.alpha *= clamp01(p * 2);
      break;
    case 'flip-x':
      s.sx *= tiny(Math.cos(hidden * Math.PI * 0.5));
      s.alpha *= clamp01(p * 2);
      break;
    case 'flip-y':
      s.sy *= tiny(Math.cos(hidden * Math.PI * 0.5));
      s.alpha *= clamp01(p * 2);
      break;
    case 'stretch':
      s.sx *= 1 + hidden * 2.5;
      s.sy *= tiny(v);
      s.alpha *= v;
      break;
    case 'squash':
      s.sx *= tiny(backOut(p));
      s.sy *= 1 + hidden * 1.5;
      s.alpha *= clamp01(p * 3);
      break;
    case 'swing': {
      // Cuelga de arriba y se balancea hasta quedar quieto.
      const k = 1 - p;
      s.rotate += dir * Math.sin(p * Math.PI * 3) * 0.6 * k * k;
      s.dy -= hidden * 0.05;
      s.alpha *= clamp01(p * 3);
      break;
    }
    case 'flicker':
      // Se prende y apaga unas veces antes de quedarse.
      s.alpha *= p >= 1 ? 1 : hash(Math.floor(p * 14)) < p ? 1 : 0.08;
      break;
    case 'shake-in': {
      const k = (1 - p) ** 2;
      s.dx += Math.sin(p * 60) * 0.04 * k;
      s.dy += Math.cos(p * 47) * 0.02 * k;
      s.alpha *= clamp01(p * 3);
      break;
    }
    case 'roll':
      s.dx -= dir * hidden * 0.6;
      s.rotate -= dir * hidden * Math.PI * 2;
      s.alpha *= clamp01(p * 2);
      break;
    case 'jump-in':
      s.dy += dir * (1 - backOut(p)) * 0.3;
      s.alpha *= clamp01(p * 3);
      break;
    default:
      // Letra por letra / palabra por palabra: en los textos se hace en drawText; en una imagen
      // se ve como «Aparecer».
      if (!text) s.alpha *= v;
  }
}

function applyLoop(s: AnimState, type: AnimLoopType, phase: number): void {
  const a = phase * Math.PI * 2;
  switch (type) {
    case 'pulse':
      s.scale *= 1 + 0.08 * Math.sin(a);
      break;
    case 'float':
      s.dy += 0.015 * Math.sin(a);
      break;
    case 'sway':
      s.rotate += 0.1 * Math.sin(a);
      break;
    case 'blink':
      s.alpha *= 0.6 + 0.4 * Math.cos(a);
      break;
    case 'shake':
      s.dx += 0.006 * Math.sin(a * 7);
      s.dy += 0.004 * Math.sin(a * 11);
      break;
    case 'spin':
      s.rotate += a;
      break;
    case 'heartbeat': {
      // Dos latidos seguidos y una pausa.
      const f = phase - Math.floor(phase);
      const beat = (c: number) => Math.max(0, 1 - Math.abs(f - c) / 0.08);
      s.scale *= 1 + 0.12 * Math.max(beat(0.1), beat(0.3) * 0.8);
      break;
    }
    case 'jelly':
      s.sx *= 1 + 0.08 * Math.sin(a * 2);
      s.sy *= 1 - 0.08 * Math.sin(a * 2);
      break;
    case 'bounce':
      s.dy -= 0.04 * Math.abs(Math.sin(a / 2));
      s.sy *= 1 - 0.05 * Math.max(0, Math.cos(a / 2) ** 8);
      break;
    case 'breathe':
      s.scale *= 1 + 0.04 * Math.sin(a);
      s.alpha *= 0.85 + 0.15 * Math.sin(a);
      break;
    case 'glitch': {
      // Saltos cortos a los costados, de vez en cuando.
      const step = Math.floor(phase * 12);
      if (hash(step) > 0.7) {
        s.dx += (hash(step + 0.5) - 0.5) * 0.04;
        s.sx *= 1 + (hash(step + 0.9) - 0.5) * 0.1;
      }
      break;
    }
    case 'pendulum':
      s.rotate += 0.25 * Math.sin(a);
      break;
    default:
      break; // por letra: en drawText
  }
}

/** Duraciones reales de entrada y salida: no pueden pasar de la duración de la capa. */
export function inOutDurations(anim: OverlayAnimations | undefined, total: number): { din: number; dout: number } {
  let din = anim?.in ? Math.max(0.05, anim.in.duration) : 0;
  let dout = anim?.out ? Math.max(0.05, anim.out.duration) : 0;
  if (din + dout > total) {
    const k = total / (din + dout);
    din *= k;
    dout *= k;
  }
  return { din, dout };
}

export const hasAnimation = (anim: OverlayAnimations | undefined): boolean =>
  !!(anim && (anim.in || anim.loop || anim.out));

/** Estado de la animación de una capa en el instante t de la línea de tiempo. */
export function animStateAt(
  anim: OverlayAnimations | undefined,
  start: number,
  duration: number,
  t: number,
  text = false,
): AnimState {
  if (!hasAnimation(anim)) return IDENTITY;
  const s = { ...IDENTITY };
  const local = t - start;
  const { din, dout } = inOutDurations(anim, duration);
  if (anim!.loop) applyLoop(s, anim!.loop.type, local / Math.max(0.1, anim!.loop.duration));
  if (anim!.in && local < din) applyInOut(s, anim!.in.type, clamp01(local / din), 1, text);
  const remaining = duration - local;
  if (anim!.out && remaining < dout) applyInOut(s, anim!.out.type, clamp01(remaining / dout), -1, text);
  return s;
}

// --- Por letra / por palabra --------------------------------------------------------------------

/**
 * Estado de una letra (o palabra). dx/dy en fracción del tamaño de letra. hue: tono del relleno
 * (arcoíris), o null para el color del texto.
 */
export interface GlyphState {
  alpha: number;
  dx: number;
  dy: number;
  scale: number;
  sx: number;
  sy: number;
  rotate: number;
  hue: number | null;
  /** Brillo extra alrededor de la letra (0–1). */
  glow: number;
}

const isGlyphInOut = (type: string | undefined) => !!type && (type.startsWith('letters-') || type.startsWith('words-'));
const isGlyphLoop = (type: string | undefined) => !!type && type.startsWith('glyph-');

/** La capa de texto necesita dibujarse letra por letra en este instante. */
export function needsGlyphs(anim: OverlayAnimations | undefined, start: number, duration: number, t: number): boolean {
  if (!anim) return false;
  if (isGlyphLoop(anim.loop?.type)) return true;
  const { din, dout } = inOutDurations(anim, duration);
  const local = t - start;
  return (isGlyphInOut(anim.in?.type) && local < din) || (isGlyphInOut(anim.out?.type) && duration - local < dout);
}

/** Las palabras (y no las letras) son la unidad de la animación. */
export const glyphsByWord = (type: string | undefined): boolean => !!type && type.startsWith('words-');

/**
 * Avance de la letra k de n: cada letra anima durante una parte del tiempo total, una tras otra
 * (con «al azar», en un orden mezclado). En la salida se van en el mismo orden en que entraron.
 */
function glyphProgress(p: number, k: number, n: number, dir: 1 | -1, random: boolean): number {
  if (n <= 1) return p;
  const w = Math.max(0.2, Math.min(0.6, 3 / n));
  const order = random ? hash(k + 0.37) : (dir > 0 ? k : n - 1 - k) / (n - 1);
  const off = order * (1 - w);
  return clamp01((p - off) / w);
}

function applyGlyphInOut(g: GlyphState, type: string, p: number, dir: 1 | -1): void {
  const v = easeOut(p);
  const hidden = 1 - v;
  switch (type) {
    case 'letters-fade':
    case 'words-fade':
    case 'letters-random':
      g.alpha *= v;
      break;
    case 'letters-up':
    case 'words-up':
      g.dy += hidden * 0.9;
      g.alpha *= v;
      break;
    case 'letters-down':
      if (dir > 0) {
        g.dy -= (1 - bounceOut(p)) * 1.4;
        g.alpha *= clamp01(p * 4);
      } else {
        g.dy += hidden * 1.2;
        g.alpha *= v;
      }
      break;
    case 'letters-pop':
    case 'words-pop':
      g.scale *= tiny(backOut(p));
      g.alpha *= clamp01(p * 3);
      break;
    case 'letters-zoom':
      g.scale *= 1 + hidden * 3;
      g.alpha *= v;
      break;
    case 'letters-spin':
      g.rotate += dir * hidden * Math.PI * 1.5;
      g.scale *= 0.2 + 0.8 * v;
      g.alpha *= v;
      break;
    case 'letters-flip':
      g.sx *= tiny(Math.cos(hidden * Math.PI * 0.5));
      g.alpha *= clamp01(p * 2);
      break;
    case 'letters-slide':
    case 'words-slide':
      g.dx += dir * hidden * 2;
      g.alpha *= v;
      break;
    case 'letters-wave':
      // Aparece dando un salto.
      g.dy -= Math.sin(p * Math.PI) * 0.6;
      g.alpha *= clamp01(p * 4);
      break;
    case 'letters-blur':
      // Se enciende con un destello.
      g.alpha *= v;
      g.glow = Math.max(g.glow, Math.sin(p * Math.PI));
      g.scale *= 1 + Math.sin(p * Math.PI) * 0.15;
      break;
  }
}

function applyGlyphLoop(g: GlyphState, type: string, phase: number, k: number, n: number): void {
  const a = phase * Math.PI * 2;
  switch (type) {
    case 'glyph-wave':
      g.dy -= 0.18 * Math.sin(a - k * 0.55);
      break;
    case 'glyph-jump': {
      // Una letra salta por vez, de izquierda a derecha.
      const f = phase - Math.floor(phase) - k / Math.max(1, n);
      const ph = f - Math.floor(f);
      if (ph < 0.22) g.dy -= 0.35 * Math.sin((ph / 0.22) * Math.PI);
      break;
    }
    case 'glyph-rainbow':
      g.hue = (((k * 28 + phase * 360) % 360) + 360) % 360;
      break;
    case 'glyph-jelly':
      g.sx *= 1 + 0.15 * Math.sin(a * 2 + k * 0.7);
      g.sy *= 1 - 0.15 * Math.sin(a * 2 + k * 0.7);
      break;
    case 'glyph-flicker': {
      const step = Math.floor(phase * 10);
      if (hash(step * 7.3 + k * 13.1) > 0.75) g.alpha *= 0.25;
      break;
    }
    case 'glyph-shake':
      g.dx += 0.05 * Math.sin(a * 9 + k * 2.1);
      g.dy += 0.05 * Math.sin(a * 13 + k * 3.7);
      break;
    case 'glyph-swing':
      g.rotate += 0.3 * Math.sin(a + k * 0.6);
      break;
  }
}

/**
 * Estado de la letra (o palabra) k de n en el instante t. Solo las animaciones por letra; el
 * resto (mover, girar o desvanecer toda la capa) ya está en animStateAt.
 */
export function glyphStateAt(
  anim: OverlayAnimations,
  start: number,
  duration: number,
  t: number,
  k: number,
  n: number,
  /** Palabra a la que pertenece y cantidad de palabras (para «Palabra por palabra»). */
  wk = k,
  wn = n,
): GlyphState {
  const g: GlyphState = { alpha: 1, dx: 0, dy: 0, scale: 1, sx: 1, sy: 1, rotate: 0, hue: null, glow: 0 };
  const local = t - start;
  const { din, dout } = inOutDurations(anim, duration);
  if (anim.loop && isGlyphLoop(anim.loop.type)) applyGlyphLoop(g, anim.loop.type, local / Math.max(0.1, anim.loop.duration), k, n);
  if (anim.in && isGlyphInOut(anim.in.type) && local < din) {
    const w = glyphsByWord(anim.in.type);
    const p = glyphProgress(clamp01(local / din), w ? wk : k, w ? wn : n, 1, anim.in.type === 'letters-random');
    applyGlyphInOut(g, anim.in.type, p, 1);
  }
  const remaining = duration - local;
  if (anim.out && isGlyphInOut(anim.out.type) && remaining < dout) {
    const w = glyphsByWord(anim.out.type);
    const p = glyphProgress(clamp01(remaining / dout), w ? wk : k, w ? wn : n, -1, anim.out.type === 'letters-random');
    applyGlyphInOut(g, anim.out.type, p, -1);
  }
  return g;
}
