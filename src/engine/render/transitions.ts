// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Transiciones entre dos clips seguidos de la pista principal (estilo CapCut).
 *
 * Las básicas (fundido, a negro, a blanco, deslizar, barrido, zoom) se dibujan con Canvas 2D.
 * Las demás son pequeños programas de WebGL que mezclan los dos cuadros; se compilan la primera
 * vez que se usan y comparten el contexto WebGL de los efectos. Sin WebGL, se ven como fundido.
 * Dependen solo del avance (nada al azar): la vista previa y la exportación se ven igual.
 */

/** Identificador de una transición (se guarda en el proyecto: no cambiar los existentes). */
export type TransitionType = string;

export interface Transition {
  type: TransitionType;
  /** Duración en segundos (los dos clips se superponen ese tiempo). */
  duration: number;
}

export type TransitionCategory = 'basic' | 'motion' | 'shape' | 'fx';

export const TRANSITION_CATEGORIES: { id: TransitionCategory; label: string }[] = [
  { id: 'basic', label: 'Básicas' },
  { id: 'motion', label: 'Movimiento' },
  { id: 'shape', label: 'Formas' },
  { id: 'fx', label: 'Efectos' },
];

export interface TransitionDef {
  id: TransitionType;
  label: string;
  category: TransitionCategory;
  /** Avance que se usa para la miniatura (0,5 si no se indica). */
  thumbAt?: number;
  /** Cuerpo GLSL `vec3 transition(vec2 uv)`; sin él se dibuja con Canvas 2D. */
  glsl?: string;
}

/** Funciones comunes de los programas. uv: 0–1 con y hacia arriba; p: avance suavizado 0–1. */
export const TRANSITION_HEADER = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_from;
uniform sampler2D u_to;
uniform vec2 u_res;
uniform float u_p;
#define PI 3.14159265
float hash(float n) { return fract(sin(n) * 43758.5453123); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float noise2(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
}
float aspect() { return u_res.x / u_res.y; }
vec3 from(vec2 uv) { return texture2D(u_from, clamp(uv, 0.0, 1.0)).rgb; }
vec3 to(vec2 uv) { return texture2D(u_to, clamp(uv, 0.0, 1.0)).rgb; }
float inside(vec2 uv) { return step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0); }
/* Fuera del cuadro: negro (para lo que se achica o gira). */
vec3 fromB(vec2 uv) { return from(uv) * inside(uv); }
vec3 toB(vec2 uv) { return to(uv) * inside(uv); }
/* Fuera del cuadro: espejo (para lo que gira o se distorsiona sin bordes negros). */
vec2 mirror(vec2 uv) { return 1.0 - abs(1.0 - mod(uv, 2.0)); }
vec2 zoomAt(vec2 uv, float z) { return (uv - 0.5) / z + 0.5; }
vec2 rotZoom(vec2 uv, float a, float z) {
  vec2 q = (uv - 0.5) * vec2(aspect(), 1.0);
  q = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a)) / z;
  return q / vec2(aspect(), 1.0) + 0.5;
}
/* Posición centrada con la proporción del cuadro (círculos que no se deforman). */
vec2 centered(vec2 uv) { return (uv - 0.5) * vec2(aspect(), 1.0); }
float maxRadius() { return 0.5 * sqrt(aspect() * aspect() + 1.0); }
`;

/** Empuja: el cuadro A sale en la dirección d y el B entra detrás. */
const push = (d: string) => `vec3 transition(vec2 uv) {
  vec2 d = ${d};
  vec2 a = uv + d * u_p;
  return inside(a) > 0.5 ? from(a) : to(a - d);
}`;

/** Barrido con borde suave: el B se descubre en la dirección d. */
const wipe = (coord: string) => `vec3 transition(vec2 uv) {
  float x = ${coord};
  float e = u_p * 1.1 - 0.05;
  return mix(to(uv), from(uv), smoothstep(e - 0.05, e + 0.05, x));
}`;

/** Catálogo. Los identificadores se guardan en el proyecto: no cambiar los existentes. */
export const TRANSITIONS: TransitionDef[] = [
  // ── Básicas ──
  { id: 'fade', label: 'Fundido', category: 'basic' },
  { id: 'black', label: 'A negro', category: 'basic', thumbAt: 0.3 },
  { id: 'white', label: 'Destello', category: 'basic', thumbAt: 0.35 },
  {
    id: 'blur',
    label: 'Desenfoque',
    category: 'basic',
    glsl: `vec3 blurOf(sampler2D t, vec2 uv, float r) {
  vec3 s = texture2D(t, uv).rgb;
  for (int i = 0; i < 12; i++) {
    float a = float(i) * PI / 6.0;
    float k = mod(float(i), 2.0) < 0.5 ? 1.0 : 0.5;
    s += texture2D(t, clamp(uv + vec2(cos(a), sin(a)) * r * k / u_res, 0.0, 1.0)).rgb;
  }
  return s / 13.0;
}
vec3 transition(vec2 uv) {
  float r = sin(u_p * PI) * u_res.x * 0.015;
  return mix(blurOf(u_from, uv, r), blurOf(u_to, uv, r), smoothstep(0.3, 0.7, u_p));
}`,
  },
  {
    id: 'dissolve',
    label: 'Disolver',
    category: 'basic',
    glsl: `vec3 transition(vec2 uv) {
  float n = noise2(centered(uv) * 14.0) * 0.7 + noise2(centered(uv) * 40.0) * 0.3;
  float e = u_p * 1.2 - 0.1;
  return mix(to(uv), from(uv), smoothstep(e - 0.04, e + 0.04, n));
}`,
  },
  {
    id: 'burn',
    label: 'Luz cálida',
    category: 'basic',
    glsl: `vec3 transition(vec2 uv) {
  vec3 c = mix(from(uv), to(uv), smoothstep(0.35, 0.65, u_p));
  float k = sin(u_p * PI);
  float x = uv.x + 0.3 * sin(uv.y * 3.0 + u_p * 4.0) - u_p * 1.6 + 0.3;
  float leak = exp(-x * x * 6.0) * k;
  vec3 warm = vec3(1.0, 0.55, 0.2) * leak * 1.4 + vec3(1.0, 0.9, 0.7) * k * 0.25;
  return 1.0 - (1.0 - c) * (1.0 - clamp(warm, 0.0, 1.0));
}`,
  },
  {
    id: 'luma',
    label: 'Por brillo',
    category: 'basic',
    glsl: `vec3 transition(vec2 uv) {
  vec3 a = from(uv);
  float l = dot(a, vec3(0.299, 0.587, 0.114));
  float e = u_p * 1.2 - 0.1;
  return mix(to(uv), a, smoothstep(e - 0.08, e + 0.08, l));
}`,
  },

  // ── Movimiento ──
  { id: 'slide', label: 'Empujar ←', category: 'motion' },
  { id: 'push-right', label: 'Empujar →', category: 'motion', glsl: push('vec2(-1.0, 0.0)') },
  { id: 'push-up', label: 'Empujar ↑', category: 'motion', glsl: push('vec2(0.0, -1.0)') },
  { id: 'push-down', label: 'Empujar ↓', category: 'motion', glsl: push('vec2(0.0, 1.0)') },
  {
    id: 'whip',
    label: 'Latigazo',
    category: 'motion',
    glsl: `vec3 at(vec2 uv) {
  vec2 a = uv + vec2(u_p, 0.0);
  return inside(a) > 0.5 ? from(a) : to(a - vec2(1.0, 0.0));
}
vec3 transition(vec2 uv) {
  float r = sin(u_p * PI) * 0.12;
  vec3 s = vec3(0.0);
  for (int i = 0; i < 9; i++) s += at(uv + vec2((float(i) / 8.0 - 0.5) * r, 0.0));
  return s / 9.0;
}`,
  },
  { id: 'zoom', label: 'Zoom', category: 'motion' },
  {
    id: 'zoom-in',
    label: 'Acercar',
    category: 'motion',
    glsl: `vec3 transition(vec2 uv) {
  float k = sin(u_p * PI) * 0.08;
  vec3 a = vec3(0.0); vec3 b = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    float f = 1.0 - float(i) * k / 5.0;
    a += from(zoomAt((uv - 0.5) * f + 0.5, 1.0 + u_p * 2.0));
    b += to(zoomAt((uv - 0.5) * f + 0.5, 1.0 + (1.0 - u_p)));
  }
  return mix(a, b, smoothstep(0.4, 0.6, u_p)) / 6.0;
}`,
  },
  {
    id: 'zoom-out',
    label: 'Alejar',
    category: 'motion',
    glsl: `vec3 transition(vec2 uv) {
  vec3 a = from(mirror(zoomAt(uv, 1.0 / (1.0 + u_p * 1.5))));
  vec3 b = to(zoomAt(uv, 1.0 + (1.0 - u_p) * 0.8));
  return mix(a, b, smoothstep(0.4, 0.6, u_p));
}`,
  },
  {
    id: 'spin',
    label: 'Girar',
    category: 'motion',
    glsl: `vec3 transition(vec2 uv) {
  vec3 a = from(mirror(rotZoom(uv, u_p * PI, 1.0 + u_p * 1.5)));
  vec3 b = to(mirror(rotZoom(uv, -(1.0 - u_p) * PI, 1.0 + (1.0 - u_p) * 1.5)));
  return mix(a, b, smoothstep(0.4, 0.6, u_p));
}`,
  },
  {
    id: 'swirl',
    label: 'Remolino',
    category: 'motion',
    glsl: `vec3 transition(vec2 uv) {
  vec2 q = centered(uv);
  float r = length(q) / maxRadius();
  float a = sin(u_p * PI) * 7.0 * (1.0 - r) * (1.0 - r);
  q = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a));
  vec2 s = mirror(q / vec2(aspect(), 1.0) + 0.5);
  return mix(from(s), to(s), smoothstep(0.35, 0.65, u_p));
}`,
  },
  {
    id: 'cube',
    label: 'Cubo',
    category: 'motion',
    glsl: `vec3 transition(vec2 uv) {
  float wa = 1.0 - u_p;
  float k = 0.3 * sin(u_p * PI);
  if (uv.x < wa) {
    float x = uv.x / wa;
    float y = (uv.y - 0.5) / (1.0 - k * x) + 0.5;
    return fromB(vec2(x, y)) * (1.0 - 0.4 * u_p);
  }
  float x = (uv.x - wa) / max(u_p, 0.001);
  float y = (uv.y - 0.5) / (1.0 - k * (1.0 - x)) + 0.5;
  return toB(vec2(x, y)) * (0.6 + 0.4 * u_p);
}`,
  },
  {
    id: 'flip',
    label: 'Voltear',
    category: 'motion',
    thumbAt: 0.3,
    glsl: `vec3 transition(vec2 uv) {
  float c = cos(u_p * PI);
  float w = max(abs(c), 0.001);
  float x = (uv.x - 0.5) / w + 0.5;
  float persp = 0.15 * sin(u_p * PI) * (x - 0.5) * sign(c);
  vec2 s = vec2(x, (uv.y - 0.5) / (1.0 + persp) + 0.5);
  return c > 0.0 ? fromB(s) : toB(s);
}`,
  },
  {
    id: 'shake',
    label: 'Sacudida',
    category: 'motion',
    glsl: `vec3 transition(vec2 uv) {
  float k = sin(u_p * PI);
  vec2 o = vec2(sin(u_p * 70.0), cos(u_p * 53.0)) * 0.04 * k;
  vec2 s = mirror(zoomAt(uv + o, 1.0 + 0.1 * k));
  return mix(from(s), to(s), smoothstep(0.45, 0.55, u_p));
}`,
  },

  // ── Formas ──
  { id: 'wipe', label: 'Barrido →', category: 'shape' },
  { id: 'wipe-left', label: 'Barrido ←', category: 'shape', glsl: wipe('1.0 - uv.x') },
  { id: 'wipe-up', label: 'Barrido ↑', category: 'shape', glsl: wipe('uv.y') },
  { id: 'wipe-down', label: 'Barrido ↓', category: 'shape', glsl: wipe('1.0 - uv.y') },
  { id: 'diagonal', label: 'Diagonal', category: 'shape', glsl: wipe('(uv.x + 1.0 - uv.y) * 0.5') },
  {
    id: 'circle-open',
    label: 'Círculo',
    category: 'shape',
    glsl: `vec3 transition(vec2 uv) {
  float r = length(centered(uv));
  float R = u_p * maxRadius();
  return mix(to(uv), from(uv), smoothstep(R - 0.01, R + 0.01, r));
}`,
  },
  {
    id: 'circle-close',
    label: 'Cerrar círculo',
    category: 'shape',
    glsl: `vec3 transition(vec2 uv) {
  float r = length(centered(uv));
  float R = (1.0 - u_p) * maxRadius();
  return mix(from(uv), to(uv), smoothstep(R - 0.01, R + 0.01, r));
}`,
  },
  {
    id: 'diamond',
    label: 'Diamante',
    category: 'shape',
    glsl: `vec3 transition(vec2 uv) {
  vec2 q = abs(centered(uv));
  float d = q.x + q.y;
  float R = u_p * (aspect() * 0.5 + 0.5);
  return mix(to(uv), from(uv), smoothstep(R - 0.01, R + 0.01, d));
}`,
  },
  {
    id: 'heart',
    label: 'Corazón',
    category: 'shape',
    glsl: `vec3 transition(vec2 uv) {
  vec2 q = centered(uv) / max(u_p * 3.2, 0.001);
  q.y = q.y * 1.1 + 0.25;
  float x2 = q.x * q.x;
  float a = x2 + q.y * q.y - 1.0; // pow() con base negativa no está definido en GLSL
  float h = a * a * a - x2 * q.y * q.y * q.y;
  return h < 0.0 ? to(uv) : from(uv);
}`,
  },
  {
    id: 'blinds',
    label: 'Persianas',
    category: 'shape',
    glsl: `vec3 transition(vec2 uv) {
  float f = fract(uv.x * 8.0);
  return f < u_p ? to(uv) : from(uv);
}`,
  },
  {
    id: 'blinds-h',
    label: 'Persianas ↕',
    category: 'shape',
    glsl: `vec3 transition(vec2 uv) {
  float f = fract(uv.y * 6.0);
  return f < u_p ? to(uv) : from(uv);
}`,
  },
  {
    id: 'curtain',
    label: 'Cortina',
    category: 'shape',
    glsl: `vec3 transition(vec2 uv) {
  float d = abs(uv.x - 0.5) * 2.0;
  return mix(to(uv), from(uv), smoothstep(u_p - 0.02, u_p + 0.02, d));
}`,
  },
  {
    id: 'split',
    label: 'Abrir',
    category: 'shape',
    glsl: `vec3 transition(vec2 uv) {
  float h = u_p * 0.5;
  if (uv.y > 0.5) { vec2 a = vec2(uv.x, uv.y - h); return a.y >= 0.5 ? from(a) : to(uv); }
  vec2 b = vec2(uv.x, uv.y + h);
  return b.y < 0.5 ? from(b) : to(uv);
}`,
  },
  {
    id: 'clock',
    label: 'Reloj',
    category: 'shape',
    glsl: `vec3 transition(vec2 uv) {
  vec2 q = centered(uv);
  float a = fract(atan(q.x, q.y) / (2.0 * PI) + 1.0);
  return a < u_p ? to(uv) : from(uv);
}`,
  },
  {
    id: 'squares',
    label: 'Cuadros',
    category: 'shape',
    glsl: `vec3 transition(vec2 uv) {
  vec2 cell = floor(uv * vec2(10.0, 6.0));
  float h = hash2(cell);
  return h < u_p * 1.1 - 0.05 ? to(uv) : from(uv);
}`,
  },

  // ── Efectos ──
  {
    id: 'glitch',
    label: 'Glitch',
    category: 'fx',
    glsl: `vec3 transition(vec2 uv) {
  float k = sin(u_p * PI);
  float band = floor(uv.y * 14.0);
  float st = floor(u_p * 18.0);
  float j = (hash(band * 3.1 + st) - 0.5) * 0.25 * k * step(0.55, hash(band + st * 1.7));
  vec2 s = vec2(uv.x + j, uv.y);
  float o = 0.015 * k;
  float m = step(0.5, u_p);
  vec3 a = vec3(from(s + vec2(o, 0.0)).r, from(s).g, from(s - vec2(o, 0.0)).b);
  vec3 b = vec3(to(s + vec2(o, 0.0)).r, to(s).g, to(s - vec2(o, 0.0)).b);
  return mix(a, b, m);
}`,
  },
  {
    id: 'rgb',
    label: 'RGB',
    category: 'fx',
    glsl: `vec3 transition(vec2 uv) {
  float o = 0.06 * sin(u_p * PI);
  vec2 d = vec2(o, 0.0);
  vec3 a = vec3(from(uv + d).r, from(uv).g, from(uv - d).b);
  vec3 b = vec3(to(uv + d).r, to(uv).g, to(uv - d).b);
  return mix(a, b, smoothstep(0.3, 0.7, u_p));
}`,
  },
  {
    id: 'pixel',
    label: 'Pixelar',
    category: 'fx',
    glsl: `vec3 transition(vec2 uv) {
  float size = 1.0 + sin(u_p * PI) * u_res.x * 0.04;
  vec2 cells = u_res / size;
  vec2 s = (floor(uv * cells) + 0.5) / cells;
  return mix(from(s), to(s), smoothstep(0.4, 0.6, u_p));
}`,
  },
  {
    id: 'ripple',
    label: 'Ondas',
    category: 'fx',
    glsl: `vec3 transition(vec2 uv) {
  vec2 q = centered(uv);
  float r = length(q);
  vec2 dir = r > 0.0 ? q / r : vec2(0.0);
  vec2 off = dir * sin(r * 45.0 - u_p * 25.0) * 0.025 * sin(u_p * PI);
  vec2 s = mirror(uv + off / vec2(aspect(), 1.0));
  return mix(from(s), to(s), smoothstep(0.3, 0.7, u_p));
}`,
  },
  {
    id: 'lens',
    label: 'Zoom radial',
    category: 'fx',
    glsl: `vec3 transition(vec2 uv) {
  float k = sin(u_p * PI) * 0.25;
  vec3 a = vec3(0.0); vec3 b = vec3(0.0);
  for (int i = 0; i < 10; i++) {
    vec2 s = (uv - 0.5) * (1.0 - k * float(i) / 9.0) + 0.5;
    a += from(s); b += to(s);
  }
  return mix(a, b, smoothstep(0.4, 0.6, u_p)) / 10.0;
}`,
  },
  {
    id: 'kaleido',
    label: 'Caleidoscopio',
    category: 'fx',
    glsl: `vec3 transition(vec2 uv) {
  float k = sin(u_p * PI);
  vec2 q = centered(uv);
  float a = atan(q.y, q.x);
  float r = length(q);
  float seg = PI / 4.0;
  float b = abs(mod(a, seg * 2.0) - seg);
  vec2 kq = vec2(cos(b), sin(b)) * r;
  vec2 s = mirror(mix(q, kq, k) / vec2(aspect(), 1.0) + 0.5);
  return mix(from(s), to(s), smoothstep(0.4, 0.6, u_p));
}`,
  },
  {
    id: 'film',
    label: 'Película',
    category: 'fx',
    glsl: `vec3 transition(vec2 uv) {
  float y = uv.y + u_p;
  vec2 a = vec2(uv.x, fract(y));
  vec3 c = y < 1.0 ? from(a) : to(a);
  float k = sin(u_p * PI);
  float f = fract(y);
  float bar = (1.0 - smoothstep(0.0, 0.03, min(f, 1.0 - f))) * k;
  float side = step(0.45, abs(uv.x - 0.5)) * k;
  float hole = step(0.5, fract(y * 9.0)) * step(abs(abs(uv.x - 0.5) - 0.475), 0.012);
  c = mix(c, vec3(0.0), bar);
  return mix(c, mix(vec3(0.0), vec3(0.85), hole), side);
}`,
  },
];

const BY_ID = new Map(TRANSITIONS.map((t) => [t.id, t]));
export const transitionDef = (id: TransitionType): TransitionDef | undefined => BY_ID.get(id);

/** Compatibilidad: lista simple (id y nombre). */
export const TRANSITION_TYPES: { id: TransitionType; label: string }[] = TRANSITIONS.map((t) => ({ id: t.id, label: t.label }));

export const MIN_TRANSITION = 0.2;
export const MAX_TRANSITION = 2;
export const DEFAULT_TRANSITION = 0.6;

/** Suaviza el avance (empieza y termina lento). */
export const ease = (p: number) => {
  const x = Math.min(1, Math.max(0, p));
  return x * x * (3 - 2 * x);
};
