// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Efectos de video (estilo CapCut): sacudida, glitch, VHS, destellos, desenfoque…
 *
 * Un efecto es una capa con inicio y duración que transforma todo lo que se ve debajo (el video
 * y las demás capas). Cada efecto es un pequeño programa de WebGL (se compila la primera vez que
 * se usa) que lee el cuadro ya compuesto y lo devuelve cambiado. Todos comparten un solo
 * contexto WebGL y un solo lienzo, para cuidar la memoria del iPhone. Sin WebGL, el video se ve
 * sin efecto.
 *
 * Los efectos dependen solo del tiempo dentro del efecto (nada al azar), así la vista previa y
 * la exportación se ven igual.
 */

import { TRANSITION_HEADER, transitionDef, type TransitionType } from './transitions';
import { uploadTexture, type TextureSize } from './glUpload';

export type EffectCategory = 'basic' | 'motion' | 'light' | 'retro' | 'distort' | 'split';

export const EFFECT_CATEGORIES: { id: EffectCategory; label: string }[] = [
  { id: 'basic', label: 'Básicos' },
  { id: 'motion', label: 'Movimiento' },
  { id: 'light', label: 'Luces' },
  { id: 'retro', label: 'Retro' },
  { id: 'distort', label: 'Distorsión' },
  { id: 'split', label: 'Divididos' },
];

export interface EffectDef {
  id: string;
  label: string;
  category: EffectCategory;
  /** Cambia con el tiempo (hay que redibujar aunque el video esté quieto). */
  animated: boolean;
  /** Nombre del deslizador de intensidad (null = el efecto no lo usa). */
  knob: string | null;
  /** Instante (s) que se usa para la miniatura. */
  thumbAt?: number;
  /** Cuerpo GLSL: `vec3 effect(vec2 uv)`. */
  glsl: string;
}

// --- Programas -----------------------------------------------------------------------------------

const VERTEX = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

/** Funciones comunes. uv: 0–1 con y hacia arriba. */
const HEADER = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_tex;
uniform vec2 u_res;     // tamaño en px
uniform float u_time;   // segundos dentro del efecto × velocidad
uniform float u_local;  // segundos dentro del efecto (sin velocidad)
uniform float u_dur;    // duración del efecto
uniform float u_amt;    // intensidad 0–1
#define PI 3.14159265
float hash(float n) { return fract(sin(n) * 43758.5453123); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float noise(float x) { float i = floor(x); float f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hash(i), hash(i + 1.0), f); }
float noise2(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec4 tx(vec2 uv) { return texture2D(u_tex, clamp(uv, 0.0, 1.0)); }
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec2 zoomAt(vec2 uv, float z) { return (uv - 0.5) / z + 0.5; }
float aspect() { return u_res.x / u_res.y; }
vec2 rotateAt(vec2 uv, float a) {
  vec2 p = (uv - 0.5) * vec2(aspect(), 1.0);
  p = vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a));
  return p / vec2(aspect(), 1.0) + 0.5;
}
vec3 blur(vec2 uv, float r) {
  vec3 s = vec3(0.0); float w = 0.0;
  for (int i = -3; i <= 3; i++) for (int j = -3; j <= 3; j++) {
    vec2 o = vec2(float(i), float(j));
    float k = exp(-dot(o, o) / 8.0);
    s += tx(uv + o * r / 3.0 / u_res).rgb * k; w += k;
  }
  return s / w;
}
vec3 hueRot(vec3 c, float a) {
  const vec3 k = vec3(0.57735);
  float ca = cos(a);
  return c * ca + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - ca);
}
vec3 screen(vec3 a, vec3 b) { return 1.0 - (1.0 - a) * (1.0 - clamp(b, 0.0, 1.0)); }
`;

/** Catálogo. Los identificadores se guardan en el proyecto: no cambiar los existentes. */
export const EFFECTS: EffectDef[] = [
  // ── Básicos ──
  {
    id: 'blur',
    label: 'Desenfoque',
    category: 'basic',
    animated: false,
    knob: 'Fuerza',
    glsl: `vec3 effect(vec2 uv) { return blur(uv, 2.0 + u_amt * 16.0); }`,
  },
  {
    id: 'dream',
    label: 'Sueño',
    category: 'basic',
    animated: true,
    knob: 'Fuerza',
    glsl: `vec3 effect(vec2 uv) {
  vec3 c = tx(uv).rgb;
  vec3 b = blur(uv, 10.0);
  vec3 d = screen(c, b * 0.6) + vec3(0.05, 0.01, 0.06);
  float v = smoothstep(0.35, 0.85, length((uv - 0.5) * vec2(1.0, 0.8)));
  d = mix(d, vec3(1.0, 0.92, 0.97), v * 0.35);
  d *= 1.0 + 0.04 * sin(u_time * 2.0);
  return mix(c, d, u_amt);
}`,
  },
  {
    id: 'rainbow',
    label: 'Arcoíris',
    category: 'basic',
    animated: true,
    knob: 'Fuerza',
    thumbAt: 0.6,
    glsl: `vec3 effect(vec2 uv) {
  vec3 c = tx(uv).rgb;
  vec3 h = hueRot(c, u_time * 3.0 + uv.x * 2.0);
  h = mix(vec3(luma(h)), h, 1.4);
  return mix(c, h, u_amt);
}`,
  },
  {
    id: 'invert',
    label: 'Negativo',
    category: 'basic',
    animated: false,
    knob: 'Fuerza',
    glsl: `vec3 effect(vec2 uv) { vec3 c = tx(uv).rgb; return mix(c, 1.0 - c, u_amt); }`,
  },
  {
    id: 'cinema',
    label: 'Cine',
    category: 'basic',
    animated: true,
    knob: 'Barras',
    thumbAt: 1,
    glsl: `vec3 effect(vec2 uv) {
  vec3 c = tx(uv).rgb;
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.35);
  float show = smoothstep(0.0, 0.6, u_local) * (1.0 - smoothstep(u_dur - 0.6, u_dur, u_local));
  float bar = 0.13 * u_amt * show;
  if (uv.y < bar || uv.y > 1.0 - bar) return vec3(0.0);
  return c;
}`,
  },

  // ── Movimiento ──
  {
    id: 'shake',
    label: 'Sacudida',
    category: 'motion',
    animated: true,
    knob: 'Fuerza',
    glsl: `vec3 effect(vec2 uv) {
  float t = u_time * 14.0;
  vec2 off = (vec2(noise(t), noise(t + 57.0)) - 0.5) * 0.08 * u_amt;
  float rot = (noise(t + 13.0) - 0.5) * 0.08 * u_amt;
  vec2 p = rotateAt(zoomAt(uv, 1.0 + 0.12 * u_amt), rot) + off;
  return tx(p).rgb;
}`,
  },
  {
    id: 'pulse',
    label: 'Latido',
    category: 'motion',
    animated: true,
    knob: 'Fuerza',
    thumbAt: 0.02,
    glsl: `vec3 effect(vec2 uv) {
  float s = exp(-fract(u_time * 2.0) * 7.0);
  vec3 c = tx(zoomAt(uv, 1.0 + u_amt * 0.16 * s)).rgb;
  return c + s * 0.08 * u_amt;
}`,
  },
  {
    id: 'zoom-in',
    label: 'Acercamiento',
    category: 'motion',
    animated: true,
    knob: 'Fuerza',
    thumbAt: 3,
    glsl: `vec3 effect(vec2 uv) {
  float p = clamp(u_local / max(u_dur, 0.01), 0.0, 1.0);
  p = p * p * (3.0 - 2.0 * p);
  return tx(zoomAt(uv, 1.0 + u_amt * 0.4 * p)).rgb;
}`,
  },
  {
    id: 'swing',
    label: 'Balanceo',
    category: 'motion',
    animated: true,
    knob: 'Fuerza',
    thumbAt: 0.4,
    glsl: `vec3 effect(vec2 uv) {
  float a = sin(u_time * 2.4) * 0.07 * u_amt;
  return tx(rotateAt(zoomAt(uv, 1.0 + 0.16 * u_amt), a)).rgb;
}`,
  },
  {
    id: 'zoom-blur',
    label: 'Desenfoque radial',
    category: 'motion',
    animated: true,
    knob: 'Fuerza',
    glsl: `vec3 effect(vec2 uv) {
  vec2 d = uv - 0.5;
  float st = u_amt * 0.14 * (0.6 + 0.4 * sin(u_time * 3.0));
  vec3 s = vec3(0.0);
  for (int i = 0; i < 16; i++) s += tx(0.5 + d * (1.0 - st * float(i) / 15.0)).rgb;
  return s / 16.0;
}`,
  },

  // ── Luces ──
  {
    id: 'flash',
    label: 'Flash',
    category: 'light',
    animated: true,
    knob: 'Fuerza',
    thumbAt: 0.05,
    glsl: `vec3 effect(vec2 uv) {
  float f = exp(-fract(u_time * 1.2) * 5.0);
  return mix(tx(uv).rgb, vec3(1.0), f * u_amt * 0.9);
}`,
  },
  {
    id: 'strobe',
    label: 'Estroboscopio',
    category: 'light',
    animated: true,
    knob: 'Fuerza',
    thumbAt: 0.05,
    glsl: `vec3 effect(vec2 uv) {
  vec3 c = tx(uv).rgb;
  return step(0.5, fract(u_time * 5.0)) > 0.5 ? c * mix(1.0, 0.3, u_amt) : mix(c, vec3(1.0), 0.6 * u_amt);
}`,
  },
  {
    id: 'glow',
    label: 'Resplandor',
    category: 'light',
    animated: true,
    knob: 'Fuerza',
    glsl: `vec3 effect(vec2 uv) {
  vec3 c = tx(uv).rgb;
  vec3 b = vec3(0.0);
  for (int i = 0; i < 24; i++) {
    float a = float(i) * 2.399963;
    float r = sqrt(float(i) + 0.5) / sqrt(24.0) * (6.0 + u_amt * 30.0);
    vec3 s = tx(uv + vec2(cos(a), sin(a)) * r / u_res * (min(u_res.x, u_res.y) / 720.0)).rgb;
    b += s * smoothstep(0.5, 0.95, luma(s));
  }
  b /= 24.0;
  return c + b * (0.6 + 1.8 * u_amt) * (0.85 + 0.15 * sin(u_time * 3.0));
}`,
  },
  {
    id: 'sparkle',
    label: 'Destellos',
    category: 'light',
    animated: true,
    knob: 'Cantidad',
    thumbAt: 0.3,
    glsl: `vec3 star(vec2 uv, float sc, float seed) {
  vec2 p = uv * vec2(aspect(), 1.0) * sc;
  vec2 id = floor(p);
  vec2 f = fract(p) - 0.5;
  float h = hash2(id + seed);
  if (h > 0.25 + 0.6 * u_amt) return vec3(0.0);
  vec2 d = f - (vec2(hash2(id + seed + 1.0), hash2(id + seed + 2.0)) - 0.5) * 0.6;
  float tw = pow(max(0.0, sin(u_time * (2.0 + h * 3.0) + h * 40.0)), 4.0);
  float size = 0.12 + 0.2 * hash2(id + seed + 3.0);
  float l = length(d);
  float glow = 0.015 / (l + 0.01) * smoothstep(0.4, 0.0, l);
  float rays = max(0.0, 1.0 - abs(d.x) * 70.0) * smoothstep(size, 0.0, abs(d.y))
             + max(0.0, 1.0 - abs(d.y) * 70.0) * smoothstep(size, 0.0, abs(d.x));
  return vec3(1.0, 0.95, 0.8) * (glow + rays) * tw;
}
vec3 effect(vec2 uv) {
  vec3 c = tx(uv).rgb;
  vec3 s = star(uv, 6.0, 0.0) + star(uv, 11.0, 17.0) * 0.7;
  return screen(c, s * 1.3);
}`,
  },
  {
    id: 'bokeh',
    label: 'Luces bokeh',
    category: 'light',
    animated: true,
    knob: 'Fuerza',
    glsl: `vec3 effect(vec2 uv) {
  vec3 c = tx(uv).rgb;
  vec2 p = uv * vec2(aspect(), 1.0);
  vec3 add = vec3(0.0);
  for (int i = 0; i < 18; i++) {
    float fi = float(i);
    float h1 = hash(fi * 3.1 + 1.0); float h2 = hash(fi * 7.3 + 2.0); float h3 = hash(fi * 1.7 + 3.0);
    vec2 ctr = vec2(fract(h1 + u_time * 0.02 * (h3 - 0.5)) * aspect(), fract(h2 + u_time * 0.04 * (0.5 + h3)));
    float r = 0.04 + 0.09 * h3;
    float disc = smoothstep(r, r * 0.8, length(p - ctr));
    vec3 col = 0.5 + 0.5 * cos(6.2831 * (h1 + vec3(0.0, 0.33, 0.67)));
    add += col * disc * (0.35 + 0.2 * sin(u_time * 1.5 + fi));
  }
  return screen(c, add * u_amt);
}`,
  },
  {
    id: 'snow',
    label: 'Nieve',
    category: 'light',
    animated: true,
    knob: 'Cantidad',
    thumbAt: 1,
    glsl: `vec3 effect(vec2 uv) {
  vec3 c = tx(uv).rgb;
  float add = 0.0;
  for (int L = 0; L < 3; L++) {
    float fl = float(L);
    float sc = 7.0 + fl * 6.0;
    vec2 p = uv * vec2(aspect(), 1.0) * sc;
    p.y += u_time * (1.6 - fl * 0.35);
    p.x += sin(u_time * 0.8 + fl * 3.0 + p.y * 0.35) * 0.35;
    vec2 id = floor(p);
    vec2 f = fract(p) - 0.5;
    float h = hash2(id + fl * 13.0);
    if (h < 0.15 + 0.75 * u_amt) {
      vec2 pos = (vec2(hash2(id + fl + 5.0), hash2(id + fl + 9.0)) - 0.5) * 0.6;
      float r = 0.07 - fl * 0.015;
      add += smoothstep(r, r * 0.3, length(f - pos)) * (1.0 - fl * 0.2);
    }
  }
  return mix(c, vec3(1.0), clamp(add, 0.0, 1.0) * 0.9);
}`,
  },
  {
    id: 'neon',
    label: 'Neón',
    category: 'light',
    animated: true,
    knob: 'Fuerza',
    glsl: `vec3 effect(vec2 uv) {
  vec3 c = tx(uv).rgb;
  vec2 e = 1.5 / u_res;
  float tl = luma(tx(uv + e * vec2(-1.0, 1.0)).rgb), t = luma(tx(uv + e * vec2(0.0, 1.0)).rgb), tr = luma(tx(uv + e * vec2(1.0, 1.0)).rgb);
  float l = luma(tx(uv + e * vec2(-1.0, 0.0)).rgb), r = luma(tx(uv + e * vec2(1.0, 0.0)).rgb);
  float bl = luma(tx(uv + e * vec2(-1.0, -1.0)).rgb), b = luma(tx(uv + e * vec2(0.0, -1.0)).rgb), br = luma(tx(uv + e * vec2(1.0, -1.0)).rgb);
  float gx = -tl - 2.0 * l - bl + tr + 2.0 * r + br;
  float gy = -bl - 2.0 * b - br + tl + 2.0 * t + tr;
  float g = length(vec2(gx, gy));
  vec3 col = 0.5 + 0.5 * cos(6.2831 * (u_time * 0.2 + uv.x * 0.5 + vec3(0.0, 0.33, 0.67)));
  vec3 neon = col * smoothstep(0.08, 0.45, g) * 1.8 + c * 0.12;
  return mix(c, neon, u_amt);
}`,
  },

  // ── Retro ──
  {
    id: 'vhs',
    label: 'VHS',
    category: 'retro',
    animated: true,
    knob: 'Fuerza',
    thumbAt: 0.8,
    glsl: `vec3 effect(vec2 uv) {
  float t = u_time;
  float y = uv.y;
  float wob = (noise(y * 40.0 + t * 8.0) - 0.5) * 0.005 * u_amt + sin(y * 300.0 + t * 20.0) * 0.0007 * u_amt;
  float band = fract(-t * 0.25);
  float inBand = smoothstep(0.06, 0.0, abs(y - band));
  wob += inBand * (hash2(vec2(floor(y * u_res.y / 2.0), floor(t * 30.0))) - 0.5) * 0.04 * u_amt;
  vec2 u = vec2(uv.x + wob, uv.y);
  float ca = 0.005 * u_amt;
  vec3 c = vec3(tx(u + vec2(ca, 0.0)).r, tx(u).g, tx(u - vec2(ca, 0.0)).b);
  vec3 o = c;
  c = mix(c, vec3(luma(c)), 0.25);
  c = c * 0.9 + 0.06;
  c *= 1.0 - 0.15 * step(0.5, fract(uv.y * u_res.y * 0.25));
  c += (hash2(floor(uv * u_res) + fract(t) * 100.0) - 0.5) * 0.14;
  c += inBand * 0.18;
  return mix(o, c, u_amt);
}`,
  },
  {
    id: 'old-film',
    label: 'Película antigua',
    category: 'retro',
    animated: true,
    knob: 'Fuerza',
    thumbAt: 0.5,
    glsl: `vec3 effect(vec2 uv) {
  float t = floor(u_time * 18.0);
  vec3 o = tx(uv).rgb;
  vec3 c = tx(uv + vec2(0.0, (hash(t) - 0.5) * 0.006)).rgb;
  float l = luma(c);
  c = vec3(l * 1.07 + 0.03, l * 0.9 + 0.02, l * 0.7);
  c *= 1.0 + (hash(t + 1.0) - 0.5) * 0.18;
  c += (hash2(floor(uv * u_res * 0.5) + t) - 0.5) * 0.2;
  float sx = hash(t + 5.0);
  c = mix(c, vec3(0.85), step(0.4, hash(t + 8.0)) * smoothstep(0.0015, 0.0, abs(uv.x - sx)) * 0.7);
  c = mix(c, vec3(0.08), step(0.9985, hash2(floor(uv * vec2(90.0, 50.0)) + t)));
  c *= mix(1.0, smoothstep(0.85, 0.3, length((uv - 0.5) * vec2(1.0, 0.8))), 0.7);
  return mix(o, c, u_amt);
}`,
  },
  {
    id: 'crt',
    label: 'Televisor',
    category: 'retro',
    animated: true,
    knob: 'Fuerza',
    glsl: `vec3 effect(vec2 uv) {
  vec2 cc = uv - 0.5;
  cc *= 1.0 + 0.25 * u_amt * dot(cc, cc);
  vec2 u = cc + 0.5;
  if (u.x < 0.0 || u.x > 1.0 || u.y < 0.0 || u.y > 1.0) return vec3(0.0);
  vec3 c = tx(u).rgb;
  float sl = 0.5 + 0.5 * sin(u.y * u_res.y * PI * 0.5);
  c *= mix(1.0, 0.65 + 0.35 * sl, u_amt);
  float m = mod(floor(uv.x * u_res.x), 3.0);
  vec3 mask = m < 1.0 ? vec3(1.0, 0.7, 0.7) : m < 2.0 ? vec3(0.7, 1.0, 0.7) : vec3(0.7, 0.7, 1.0);
  c *= mix(vec3(1.0), mask, 0.6 * u_amt) * (1.0 + 0.3 * u_amt);
  c *= mix(1.0, smoothstep(0.75, 0.3, length(cc)), 0.8 * u_amt);
  c *= 1.0 - 0.04 * u_amt * sin(u_time * 50.0);
  return c;
}`,
  },
  {
    id: 'pixelate',
    label: 'Pixelado',
    category: 'retro',
    animated: false,
    knob: 'Tamaño',
    glsl: `vec3 effect(vec2 uv) {
  float size = mix(3.0, 48.0, u_amt) * min(u_res.x, u_res.y) / 720.0;
  vec2 cell = size / u_res;
  return tx((floor(uv / cell) + 0.5) * cell).rgb;
}`,
  },

  // ── Distorsión ──
  {
    id: 'glitch',
    label: 'Glitch',
    category: 'distort',
    animated: true,
    knob: 'Fuerza',
    thumbAt: 1.75,
    glsl: `vec3 effect(vec2 uv) {
  float t = floor(u_time * 10.0);
  float on = step(0.45, hash(t * 1.7 + 0.3));
  float rows = 8.0 + floor(hash(t) * 24.0);
  float row = floor(uv.y * rows);
  float shift = hash2(vec2(row, t)) > 1.0 - 0.5 * u_amt ? (hash2(vec2(row, t + 3.0)) - 0.5) * 0.25 * u_amt : 0.0;
  vec2 u = uv + vec2(shift * on, 0.0);
  float ca = (0.004 + 0.02 * on * hash(t + 9.0)) * u_amt;
  vec3 c = vec3(tx(u + vec2(ca, 0.0)).r, tx(u).g, tx(u - vec2(ca, 0.0)).b);
  if (on > 0.5 && hash2(floor(uv * vec2(6.0, 10.0)) + t) > 1.0 - 0.06 * u_amt) c = 1.0 - c;
  c += (hash2(floor(uv * u_res) + t) - 0.5) * 0.08 * u_amt;
  return c;
}`,
  },
  {
    id: 'rgb-split',
    label: 'Separación RGB',
    category: 'distort',
    animated: true,
    knob: 'Fuerza',
    glsl: `vec3 effect(vec2 uv) {
  float o = u_amt * 0.018 * (0.55 + 0.45 * sin(u_time * 4.0));
  vec2 d = vec2(o, o * 0.3);
  return vec3(tx(uv + d).r, tx(uv).g, tx(uv - d).b);
}`,
  },
  {
    id: 'wave',
    label: 'Ondas',
    category: 'distort',
    animated: true,
    knob: 'Fuerza',
    glsl: `vec3 effect(vec2 uv) {
  vec2 u = uv;
  u.x += sin(uv.y * 18.0 + u_time * 4.0) * 0.014 * u_amt;
  u.y += cos(uv.x * 14.0 + u_time * 3.0) * 0.014 * u_amt;
  return tx(zoomAt(u, 1.0 + 0.03 * u_amt)).rgb;
}`,
  },
  {
    id: 'fisheye',
    label: 'Ojo de pez',
    category: 'distort',
    animated: true,
    knob: 'Fuerza',
    glsl: `vec3 effect(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(aspect(), 1.0);
  float R = length(vec2(aspect(), 1.0) * 0.5);
  float k = u_amt * 0.9 * (0.92 + 0.08 * sin(u_time * 2.0));
  vec2 q = p * pow(length(p) / R + 1e-4, k);
  return tx(q / vec2(aspect(), 1.0) + 0.5).rgb;
}`,
  },
  {
    id: 'heat',
    label: 'Calor',
    category: 'distort',
    animated: true,
    knob: 'Fuerza',
    glsl: `vec3 effect(vec2 uv) {
  float n = noise2(vec2(uv.x * 12.0, uv.y * 6.0 - u_time * 2.0));
  float m = noise2(vec2(uv.x * 25.0 + 5.0, uv.y * 12.0 - u_time * 3.0));
  vec3 c = tx(zoomAt(uv, 1.0 + 0.03 * u_amt) + (vec2(n, m) - 0.5) * 0.025 * u_amt).rgb;
  return c * vec3(1.0 + 0.1 * u_amt, 1.0, 1.0 - 0.1 * u_amt);
}`,
  },

  // ── Divididos ──
  {
    id: 'mirror',
    label: 'Espejo',
    category: 'split',
    animated: false,
    knob: null,
    glsl: `vec3 effect(vec2 uv) { return tx(vec2(uv.x > 0.5 ? 1.0 - uv.x : uv.x, uv.y)).rgb; }`,
  },
  {
    id: 'kaleido',
    label: 'Caleidoscopio',
    category: 'split',
    animated: true,
    knob: 'Partes',
    glsl: `vec3 effect(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(aspect(), 1.0);
  float r = length(p);
  float a = atan(p.y, p.x) + u_time * 0.3;
  float seg = 2.0 * PI / floor(mix(3.0, 10.0, u_amt));
  a = mod(a, seg);
  a = abs(a - seg * 0.5);
  vec2 q = vec2(cos(a), sin(a)) * r / vec2(aspect(), 1.0) + 0.5;
  return tx(1.0 - abs(1.0 - mod(q, 2.0))).rgb;
}`,
  },
  {
    id: 'grid',
    label: 'Cuadrícula',
    category: 'split',
    animated: false,
    knob: 'Partes',
    glsl: `vec3 effect(vec2 uv) { return tx(fract(uv * floor(mix(2.0, 4.99, u_amt)))).rgb; }`,
  },
];

/** Identificador de un efecto del catálogo (se guarda en el proyecto). */
export type EffectId = string;

const BY_ID = new Map(EFFECTS.map((e) => [e.id, e]));
export const effectDef = (id: EffectId): EffectDef | undefined => BY_ID.get(id);

/** Parámetros de un efecto en un instante. */
export interface EffectParams {
  effect: EffectId;
  /** 0–1 */
  intensity: number;
  /** 0.25–3 (1 = normal) */
  speed: number;
  /** Segundos desde el inicio del efecto. */
  local: number;
  /** Duración del efecto (s). */
  duration: number;
}

interface Program {
  program: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
}

/**
 * Aplica efectos con WebGL sobre un lienzo 2D. Un solo contexto y un programa por efecto
 * (compilado al usarse por primera vez).
 */
export class EffectPass {
  private canvas: HTMLCanvasElement | null = null;
  private gl: WebGLRenderingContext | null = null;
  private texture: WebGLTexture | null = null;
  /** Segunda textura (el cuadro de llegada de las transiciones). */
  private texture2: WebGLTexture | null = null;
  private size1: TextureSize = { w: 0, h: 0 };
  private size2: TextureSize = { w: 0, h: 0 };
  private vertex: WebGLShader | null = null;
  private buffer: WebGLBuffer | null = null;
  private programs = new Map<string, Program | null>();
  private broken = false;

  /** Aplica el efecto a todo el lienzo de `ctx`. Devuelve false si no se pudo (sin WebGL). */
  apply(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, p: EffectParams): boolean {
    if (this.broken) return false;
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    if (W < 2 || H < 2) return false;
    try {
      const gl = this.ensure();
      if (!gl || !this.canvas || gl.isContextLost()) return false;
      const prog = this.program(p.effect);
      if (!prog) return false;
      if (this.canvas.width !== W || this.canvas.height !== H) {
        this.canvas.width = W;
        this.canvas.height = H;
      }
      gl.useProgram(prog.program);
      gl.viewport(0, 0, W, H);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      uploadTexture(gl, this.size1, ctx.canvas as TexImageSource);
      const { u } = prog;
      gl.uniform1i(u.tex, 0);
      gl.uniform2f(u.res, W, H);
      gl.uniform1f(u.time, p.local * p.speed);
      gl.uniform1f(u.local, p.local);
      gl.uniform1f(u.dur, p.duration);
      gl.uniform1f(u.amt, Math.max(0, Math.min(1, p.intensity)));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'copy';
      ctx.drawImage(this.canvas, 0, 0);
      ctx.restore();
      return true;
    } catch (err) {
      console.warn('Efecto no disponible', err);
      this.broken = true;
      return false;
    }
  }

  /**
   * Transición: mezcla los cuadros `from` y `to` (del tamaño del lienzo de `ctx`) y deja el
   * resultado en `ctx`. p es el avance suavizado (0–1). Devuelve false si no se pudo.
   */
  transition(
    ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
    from: TexImageSource,
    to: TexImageSource,
    id: TransitionType,
    p: number,
    /** Avance lineal (sin suavizar). */
    t = p,
  ): boolean {
    if (this.broken) return false;
    const W = ctx.canvas.width;
    const H = ctx.canvas.height;
    if (W < 2 || H < 2) return false;
    try {
      const gl = this.ensure();
      if (!gl || !this.canvas || gl.isContextLost()) return false;
      const prog = this.transitionProgram(id);
      if (!prog) return false;
      if (this.canvas.width !== W || this.canvas.height !== H) {
        this.canvas.width = W;
        this.canvas.height = H;
      }
      gl.useProgram(prog.program);
      gl.viewport(0, 0, W, H);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.texture2);
      uploadTexture(gl, this.size2, to);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      uploadTexture(gl, this.size1, from);
      const { u } = prog;
      gl.uniform1i(u.from, 0);
      gl.uniform1i(u.to, 1);
      gl.uniform2f(u.res, W, H);
      gl.uniform1f(u.p, Math.max(0, Math.min(1, p)));
      gl.uniform1f(u.t, Math.max(0, Math.min(1, t)));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'copy';
      ctx.drawImage(this.canvas, 0, 0);
      ctx.restore();
      return true;
    } catch (err) {
      console.warn('Transición no disponible', err);
      this.broken = true;
      return false;
    }
  }

  private program(id: EffectId): Program | null {
    if (this.programs.has(id)) return this.programs.get(id)!;
    const def = effectDef(id);
    const result = def
      ? this.link(
          `${HEADER}\n${def.glsl}\nvoid main() { gl_FragColor = vec4(clamp(effect(v_uv), 0.0, 1.0), 1.0); }`,
          ['tex', 'res', 'time', 'local', 'dur', 'amt'],
          `el efecto ${id}`,
        )
      : null;
    this.programs.set(id, result);
    return result;
  }

  private transitionProgram(id: TransitionType): Program | null {
    const key = `transition:${id}`;
    if (this.programs.has(key)) return this.programs.get(key)!;
    const def = transitionDef(id);
    const result = def?.glsl
      ? this.link(
          `${TRANSITION_HEADER}\n${def.glsl}\nvoid main() { gl_FragColor = vec4(clamp(transition(v_uv), 0.0, 1.0), 1.0); }`,
          ['from', 'to', 'res', 'p', 't'],
          `la transición ${id}`,
        )
      : null;
    this.programs.set(key, result);
    return result;
  }

  /** Compila y enlaza un programa; null si no compila en este equipo (no rompe los demás). */
  private link(fragment: string, uniforms: string[], name: string): Program | null {
    const gl = this.gl!;
    try {
      const fs = this.compile(gl.FRAGMENT_SHADER, fragment);
      const program = gl.createProgram()!;
      gl.attachShader(program, this.vertex!);
      gl.attachShader(program, fs);
      gl.bindAttribLocation(program, 0, 'a_pos');
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link');
      const u: Program['u'] = {};
      for (const n of uniforms) u[n] = gl.getUniformLocation(program, `u_${n}`);
      return { program, u };
    } catch (err) {
      console.warn(`No se pudo preparar ${name}`, err);
      return null;
    }
  }

  private compile(type: number, src: string): WebGLShader {
    const gl = this.gl!;
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  }

  private ensure(): WebGLRenderingContext | null {
    if (this.gl) return this.gl;
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false, antialias: false, alpha: false });
    if (!gl) {
      this.broken = true;
      return null;
    }
    this.gl = gl;
    this.vertex = this.compile(gl.VERTEX_SHADER, VERTEX);
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    const makeTexture = (unit: number) => {
      const tex = gl.createTexture();
      gl.activeTexture(unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return tex;
    };
    this.texture2 = makeTexture(gl.TEXTURE1);
    this.texture = makeTexture(gl.TEXTURE0);
    this.size1 = { w: 0, h: 0 };
    this.size2 = { w: 0, h: 0 };
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => {
      this.gl = null;
      this.canvas = null;
      this.programs.clear();
    });
    this.canvas = canvas;
    return gl;
  }
}

let shared: EffectPass | null = null;
let preview: EffectPass | null = null;
/** El EffectPass del video (vista previa y exportación): un solo contexto WebGL para todos los efectos. */
export const effectPass = (): EffectPass => (shared ??= new EffectPass());
/**
 * Otro EffectPass, chico, para las miniaturas animadas de las galerías. Si compartieran el del
 * video, mientras se reproduce un tramo con la galería abierta el lienzo WebGL cambiaría de
 * 1280×720 a 192×108 y de vuelta en cada cuadro (y la GPU reservaría memoria cada vez).
 */
export const previewEffectPass = (): EffectPass => (preview ??= new EffectPass());

// --- Miniaturas ----------------------------------------------------------------------------------

let thumbCanvas: HTMLCanvasElement | null = null;

/** Dibuja un efecto sobre una imagen chica en `ctx` (para miniaturas y vistas previas animadas). */
export function drawEffectPreview(
  ctx: CanvasRenderingContext2D,
  image: CanvasImageSource & { width: number; height: number },
  effect: EffectId,
  local: number,
  intensity = 0.7,
): void {
  const { width: w, height: h } = ctx.canvas;
  // Cubre todo el lienzo (como object-fit: cover)
  const s = Math.max(w / image.width, h / image.height);
  ctx.drawImage(image, (w - image.width * s) / 2, (h - image.height * s) / 2, image.width * s, image.height * s);
  previewEffectPass().apply(ctx, { effect, intensity, speed: 1, local, duration: 3 });
}

/** Miniatura de un efecto como JPEG en data URL (un solo lienzo chico reutilizado). */
export function effectThumbnail(
  image: CanvasImageSource & { width: number; height: number },
  effect: EffectId,
  width = 160,
): string {
  thumbCanvas ??= document.createElement('canvas');
  thumbCanvas.width = width;
  thumbCanvas.height = Math.round((width * 9) / 16);
  const ctx = thumbCanvas.getContext('2d')!;
  drawEffectPreview(ctx, image, effect, effectDef(effect)?.thumbAt ?? 0.7);
  return thumbCanvas.toDataURL('image/jpeg', 0.8);
}
