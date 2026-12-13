// SPDX-License-Identifier: GPL-3.0-or-later
// Animaciones de las capas: entrada, general (en bucle) y salida.
// Son funciones puras del tiempo: la vista previa y la exportación calculan exactamente lo
// mismo para un instante dado, sin guardar estado entre cuadros.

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
} as const;
export type AnimInOutType = keyof typeof ANIM_IN_OUT;

export const ANIM_LOOP = {
  pulse: 'Latido',
  float: 'Flotar',
  sway: 'Balanceo',
  blink: 'Parpadeo',
  shake: 'Temblor',
  spin: 'Girar',
} as const;
export type AnimLoopType = keyof typeof ANIM_LOOP;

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

/** Cómo se ve la capa en un instante. dx/dy en fracción del alto del lienzo, rotate en radianes. */
export interface AnimState {
  alpha: number;
  dx: number;
  dy: number;
  scale: number;
  rotate: number;
  /** Fracción del texto visible (máquina de escribir). */
  chars: number;
}

export const IDENTITY: AnimState = { alpha: 1, dx: 0, dy: 0, scale: 1, rotate: 0, chars: 1 };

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

/**
 * Aplica una entrada o salida. p: 0 = capa oculta, 1 = en su lugar (en la salida p va de 1 a 0).
 * dir: +1 entrada, −1 salida (los desplazamientos siguen la dirección del nombre).
 */
function applyInOut(s: AnimState, type: AnimInOutType, p: number, dir: 1 | -1): void {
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
      s.scale *= dir > 0 ? Math.max(0.01, v) : 1 + hidden * 0.8;
      s.alpha *= v;
      break;
    case 'zoom-out':
      // Entra achicándose desde grande; sale achicándose hasta desaparecer.
      s.scale *= dir > 0 ? 1 + hidden * 0.8 : Math.max(0.01, v);
      s.alpha *= v;
      break;
    case 'pop':
      s.scale *= Math.max(0.01, backOut(p));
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
      s.chars *= p;
      break;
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
): AnimState {
  if (!hasAnimation(anim)) return IDENTITY;
  const s = { ...IDENTITY };
  const local = t - start;
  const { din, dout } = inOutDurations(anim, duration);
  if (anim!.loop) applyLoop(s, anim!.loop.type, local / Math.max(0.1, anim!.loop.duration));
  if (anim!.in && local < din) applyInOut(s, anim!.in.type, clamp01(local / din), 1);
  const remaining = duration - local;
  if (anim!.out && remaining < dout) applyInOut(s, anim!.out.type, clamp01(remaining / dout), -1);
  return s;
}
