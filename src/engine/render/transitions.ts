// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Transiciones entre dos clips seguidos de la pista principal (estilo CapCut).
 *
 * Fundido y «A negro» se dibujan con Canvas 2D. Las demás son pequeños programas de WebGL que
 * mezclan los dos cuadros (con movimiento de cámara, desenfoque de movimiento, luces o 3D); se
 * compilan la primera vez que se usan y comparten el contexto WebGL de los efectos. Sin WebGL,
 * Destello, Empujar, Barrido y Zoom tienen una versión simple en 2D y el resto se ve como fundido.
 * Dependen solo del avance (nada al azar): la vista previa y la exportación se ven igual.
 */

/** Identificador de una transición (se guarda en el proyecto: no cambiar los existentes). */
export type TransitionType = string;

export interface Transition {
  type: TransitionType;
  /** Duración en segundos (los dos clips se superponen ese tiempo). */
  duration: number;
}

export type TransitionCategory = 'popular' | 'basic' | 'camera' | '3d' | 'shape' | 'fx';

/** Categorías de la galería; «Populares» junta las marcadas con popular. */
export const TRANSITION_CATEGORIES: { id: TransitionCategory; label: string }[] = [
  { id: 'popular', label: 'Populares' },
  { id: 'basic', label: 'Básicas' },
  { id: 'camera', label: 'Cámara' },
  { id: '3d', label: '3D' },
  { id: 'shape', label: 'Formas' },
  { id: 'fx', label: 'Efectos' },
];

export interface TransitionDef {
  id: TransitionType;
  label: string;
  category: Exclude<TransitionCategory, 'popular'>;
  /** Aparece también en «Populares». */
  popular?: boolean;
  /** Avance que se usa para la miniatura (0,5 si no se indica). */
  thumbAt?: number;
  /** Cuerpo GLSL `vec3 transition(vec2 uv)`; sin él se dibuja con Canvas 2D. */
  glsl?: string;
}

/**
 * Funciones comunes de los programas. uv: 0–1 con y hacia arriba. u_t: avance lineal 0–1;
 * u_p: avance suavizado. Las transiciones «con movimiento» usan expoInOut (arrancan lento,
 * pasan muy rápido por la mitad y frenan, como en CapCut) y un desenfoque de movimiento que
 * depende de la velocidad (speedOf), así el corte entre los dos clips queda escondido.
 */
export const TRANSITION_HEADER = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_from;
uniform sampler2D u_to;
uniform vec2 u_res;
uniform float u_p;
uniform float u_t;
#define PI 3.14159265
float hash(float n) { return fract(sin(n) * 43758.5453123); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float noise2(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { return noise2(p) * 0.55 + noise2(p * 2.1 + 3.7) * 0.3 + noise2(p * 4.3 + 7.1) * 0.15; }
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
float expoInOut(float t) {
  t = clamp(t, 0.0, 1.0);
  return t < 0.5 ? 0.5 * pow(2.0, 20.0 * t - 10.0) : 1.0 - 0.5 * pow(2.0, 10.0 - 20.0 * t);
}
float cubicInOut(float t) {
  t = clamp(t, 0.0, 1.0);
  return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(2.0 - 2.0 * t, 3.0) * 0.5;
}
/* 0 → 1 → 0 suave. */
float bump(float t) { return sin(clamp(t, 0.0, 1.0) * PI); }
/* Velocidad de expoInOut (1 en la mitad, casi 0 en los extremos): cuánto desenfocar. */
float speedOf(float t) { float x = 1.0 - abs(clamp(t, 0.0, 1.0) * 2.0 - 1.0); return pow(2.0, 10.0 * x - 10.0); }
/* Borde brillante de una máscara (d: distancia al borde). */
float glowEdge(float d, float w) { return exp(-(d * d) / (w * w)); }
`;

/** Empuja con desenfoque de movimiento: el A sale en la dirección d y el B entra detrás. */
const push = (d: string, blur = 0.22, light = 0.0) => `vec3 at(vec2 uv, float e) {
  vec2 d = ${d};
  vec2 a = uv + d * e;
  return inside(a) > 0.5 ? from(a) : to(a - d);
}
vec3 transition(vec2 uv) {
  float e = expoInOut(u_t);
  float v = speedOf(u_t);
  vec2 dir = ${d} * v * ${blur.toFixed(2)};
  vec3 c = vec3(0.0);
  for (int i = 0; i < 12; i++) c += at(uv + dir * (float(i) / 11.0 - 0.5), e);
  return c / 12.0 * (1.0 + ${light.toFixed(2)} * v);
}`;

/** Barrido con borde suave y una línea de luz. */
const wipe = (coord: string) => `vec3 transition(vec2 uv) {
  float x = ${coord};
  float e = cubicInOut(u_t) * 1.2 - 0.1;
  vec3 c = mix(to(uv), from(uv), smoothstep(e - 0.03, e + 0.03, x));
  return c + vec3(1.0, 0.95, 0.85) * glowEdge(x - e, 0.02) * 0.6 * bump(u_t);
}`;

/** Una forma que crece (o se achica) con borde brillante. d: distancia; R: radio. */
const shape = (d: string, maxR: string, closing = false) => `vec3 transition(vec2 uv) {
  float e = cubicInOut(u_t);
  float d = ${d};
  float R = ${closing ? '(1.0 - e)' : 'e'} * ${maxR};
  float m = smoothstep(R - 0.008, R + 0.008, d);
  vec3 c = ${closing ? 'mix(from(uv), to(uv), m)' : 'mix(to(uv), from(uv), m)'};
  return c + vec3(1.0) * glowEdge(d - R, 0.012) * 0.55 * bump(u_t);
}`;

/** Catálogo. Los identificadores se guardan en el proyecto: no cambiar los existentes. */
export const TRANSITIONS: TransitionDef[] = [
  // ── Básicas ──
  { id: 'fade', label: 'Fundido', category: 'basic' },
  { id: 'black', label: 'A negro', category: 'basic', thumbAt: 0.3 },
  {
    id: 'white',
    label: 'Destello',
    category: 'basic',
    popular: true,
    thumbAt: 0.4,
    glsl: `vec3 bloom(sampler2D t, vec2 uv, float r) {
  vec3 s = texture2D(t, uv).rgb;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * PI / 4.0;
    s += texture2D(t, clamp(uv + vec2(cos(a), sin(a)) * r / u_res, 0.0, 1.0)).rgb;
  }
  return s / 9.0;
}
vec3 transition(vec2 uv) {
  float k = bump(u_t);
  float r = k * u_res.x * 0.012;
  vec3 c = mix(bloom(u_from, uv, r), bloom(u_to, uv, r), smoothstep(0.42, 0.58, u_t));
  // Sobreexposición: los claros se queman primero, luego todo pasa por blanco.
  float k2 = k * k;
  return c * (1.0 + k2 * 1.3) + vec3(k2 * k2 * 0.95);
}`,
  },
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
  float k = bump(u_t);
  float r = k * u_res.x * 0.02;
  vec2 z = zoomAt(uv, 1.0 + 0.08 * k);
  return mix(blurOf(u_from, z, r), blurOf(u_to, z, r), smoothstep(0.35, 0.65, u_t));
}`,
  },
  {
    id: 'dissolve',
    label: 'Disolver',
    category: 'basic',
    glsl: `vec3 transition(vec2 uv) {
  float n = fbm(centered(uv) * 9.0);
  float e = cubicInOut(u_t) * 1.3 - 0.15;
  float m = smoothstep(e - 0.03, e + 0.03, n);
  vec3 c = mix(to(uv), from(uv), m);
  return c + vec3(1.0, 0.8, 0.5) * glowEdge(n - e, 0.025) * 0.7 * bump(u_t);
}`,
  },
  {
    id: 'burn',
    label: 'Luz cálida',
    category: 'basic',
    popular: true,
    glsl: `vec3 transition(vec2 uv) {
  float k = bump(u_t);
  vec3 c = mix(from(uv), to(uv), smoothstep(0.4, 0.6, u_t));
  // Fuga de luz: manchas naranjas que cruzan la imagen y una quemadura blanca al centro.
  vec2 q = centered(uv);
  float x = q.x - mix(-1.4, 1.4, u_t) + 0.25 * sin(q.y * 4.0 + u_t * 6.0);
  float leak = exp(-x * x * 3.5);
  float n = fbm(q * 2.0 + vec2(u_t * 1.5, 0.0));
  vec3 warm = vec3(1.0, 0.45, 0.12) * leak * (0.8 + 0.6 * n) + vec3(1.0, 0.85, 0.55) * pow(leak, 4.0);
  c = 1.0 - (1.0 - c) * (1.0 - clamp(warm * k * 1.1, 0.0, 1.0));
  return c + vec3(1.0, 0.9, 0.75) * pow(k, 8.0) * 0.35;
}`,
  },
  {
    id: 'luma',
    label: 'Por brillo',
    category: 'basic',
    glsl: `vec3 transition(vec2 uv) {
  vec3 a = from(uv);
  float l = dot(a, vec3(0.299, 0.587, 0.114));
  float e = cubicInOut(u_t) * 1.2 - 0.1;
  return mix(to(uv), a, smoothstep(e - 0.08, e + 0.08, l));
}`,
  },
  {
    id: 'dream',
    label: 'Sueño',
    category: 'basic',
    glsl: `vec3 transition(vec2 uv) {
  float k = bump(u_t);
  vec2 w = vec2(sin(uv.y * 18.0 + u_t * 9.0), cos(uv.x * 14.0 + u_t * 7.0)) * 0.018 * k;
  vec3 c = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    float f = float(i) / 5.0 - 0.5;
    vec2 s = mirror(uv + w * (1.0 + f) + vec2(f * 0.012 * k, 0.0));
    c += mix(from(s), to(s), smoothstep(0.3, 0.7, u_t));
  }
  c /= 6.0;
  vec3 glow = c * c * 1.2;
  return c + glow * k * 0.6 + vec3(0.06, 0.02, 0.08) * k;
}`,
  },

  // ── Cámara (movimiento con desenfoque) ──
  { id: 'slide', label: 'Empujar ←', category: 'camera', popular: true, glsl: push('vec2(1.0, 0.0)') },
  { id: 'push-right', label: 'Empujar →', category: 'camera', glsl: push('vec2(-1.0, 0.0)') },
  { id: 'push-up', label: 'Empujar ↑', category: 'camera', glsl: push('vec2(0.0, -1.0)') },
  { id: 'push-down', label: 'Empujar ↓', category: 'camera', glsl: push('vec2(0.0, 1.0)') },
  { id: 'whip', label: 'Latigazo', category: 'camera', popular: true, glsl: push('vec2(1.0, 0.0)', 0.7, 0.25) },
  { id: 'whip-right', label: 'Latigazo →', category: 'camera', glsl: push('vec2(-1.0, 0.0)', 0.7, 0.25) },
  { id: 'whip-up', label: 'Latigazo ↑', category: 'camera', glsl: push('vec2(0.0, -1.0)', 0.7, 0.25) },
  { id: 'whip-down', label: 'Latigazo ↓', category: 'camera', glsl: push('vec2(0.0, 1.0)', 0.7, 0.25) },
  {
    id: 'zoom',
    label: 'Zoom destello',
    category: 'camera',
    popular: true,
    thumbAt: 0.42,
    glsl: `vec3 at(vec2 uv) {
  float e = cubicInOut(u_t);
  return u_t < 0.5 ? from(zoomAt(uv, 1.0 + e * 1.2)) : to(zoomAt(uv, 1.0 + (1.0 - e) * 1.2));
}
vec3 transition(vec2 uv) {
  float s = bump(u_t) * 0.12;
  vec3 c = vec3(0.0);
  for (int i = 0; i < 10; i++) c += at((uv - 0.5) * (1.0 - s * float(i) / 9.0) + 0.5);
  c /= 10.0;
  float f = pow(1.0 - abs(u_t * 2.0 - 1.0), 4.0);
  return mix(c, vec3(1.0), f * 0.9);
}`,
  },
  {
    id: 'zoom-in',
    label: 'Acercar',
    category: 'camera',
    popular: true,
    glsl: `vec3 at(vec2 uv) {
  float e = expoInOut(u_t);
  return u_t < 0.5 ? from(zoomAt(uv, 1.0 + e * 4.0)) : to(zoomAt(uv, 1.0 + (1.0 - e) * 4.0));
}
vec3 transition(vec2 uv) {
  float v = speedOf(u_t);
  float s = v * 0.4;
  vec3 c = vec3(0.0);
  for (int i = 0; i < 12; i++) c += at((uv - 0.5) * (1.0 - s * float(i) / 11.0) + 0.5);
  return c / 12.0 + vec3(0.1) * v;
}`,
  },
  {
    id: 'zoom-out',
    label: 'Alejar',
    category: 'camera',
    glsl: `vec3 at(vec2 uv) {
  float e = expoInOut(u_t);
  return u_t < 0.5 ? from(mirror(zoomAt(uv, 1.0 / (1.0 + e * 4.0)))) : to(mirror(zoomAt(uv, 1.0 / (1.0 + (1.0 - e) * 4.0))));
}
vec3 transition(vec2 uv) {
  float v = speedOf(u_t);
  float s = v * 0.4;
  vec3 c = vec3(0.0);
  for (int i = 0; i < 12; i++) c += at((uv - 0.5) * (1.0 + s * float(i) / 11.0) + 0.5);
  return c / 12.0 + vec3(0.08) * v;
}`,
  },
  {
    id: 'spin',
    label: 'Girar',
    category: 'camera',
    popular: true,
    glsl: `vec3 at(vec2 uv, float a) {
  float e = expoInOut(u_t);
  float z = 1.0 + 0.5 * bump(u_t);
  return u_t < 0.5 ? from(mirror(rotZoom(uv, a + e * PI, z))) : to(mirror(rotZoom(uv, a - (1.0 - e) * PI, z)));
}
vec3 transition(vec2 uv) {
  float span = speedOf(u_t) * 0.9;
  vec3 c = vec3(0.0);
  for (int i = 0; i < 12; i++) c += at(uv, (float(i) / 11.0 - 0.5) * span);
  return c / 12.0;
}`,
  },
  {
    id: 'spin-zoom',
    label: 'Giro y zoom',
    category: 'camera',
    glsl: `vec3 at(vec2 uv, float k) {
  float e = expoInOut(u_t);
  float a = (u_t < 0.5 ? e : e - 1.0) * PI * 2.0;
  float z = u_t < 0.5 ? 1.0 + e * 3.0 : 1.0 + (1.0 - e) * 3.0;
  vec2 s = mirror(rotZoom(uv, a + k * 0.5, z * (1.0 + k * 0.3)));
  return u_t < 0.5 ? from(s) : to(s);
}
vec3 transition(vec2 uv) {
  float v = speedOf(u_t);
  vec3 c = vec3(0.0);
  for (int i = 0; i < 12; i++) c += at(uv, (float(i) / 11.0 - 0.5) * v);
  return c / 12.0 + vec3(0.08) * v;
}`,
  },
  {
    id: 'swirl',
    label: 'Remolino',
    category: 'camera',
    glsl: `vec3 at(vec2 uv, float k) {
  vec2 q = centered(uv);
  float r = length(q) / maxRadius();
  float e = expoInOut(u_t);
  float a = (u_t < 0.5 ? e : e - 1.0) * 9.0 * (1.0 - r) * (1.0 - r) + k;
  q = vec2(q.x * cos(a) - q.y * sin(a), q.x * sin(a) + q.y * cos(a));
  vec2 s = mirror(q / vec2(aspect(), 1.0) + 0.5);
  return u_t < 0.5 ? from(s) : to(s);
}
vec3 transition(vec2 uv) {
  float v = speedOf(u_t);
  vec3 c = vec3(0.0);
  for (int i = 0; i < 10; i++) c += at(uv, (float(i) / 9.0 - 0.5) * 0.5 * v);
  return c / 10.0;
}`,
  },
  {
    id: 'shake',
    label: 'Sacudida',
    category: 'camera',
    glsl: `vec3 at(vec2 uv) {
  float k = bump(u_t);
  vec2 o = vec2(sin(u_t * 83.0), cos(u_t * 61.0)) * 0.06 * k;
  vec2 s = mirror(zoomAt(uv + o, 1.0 + 0.2 * k));
  return u_t < 0.5 ? from(s) : to(s);
}
vec3 transition(vec2 uv) {
  float k = bump(u_t);
  vec2 dir = vec2(cos(u_t * 83.0), -sin(u_t * 61.0)) * 0.05 * k;
  vec3 c = vec3(0.0);
  for (int i = 0; i < 8; i++) c += at(uv + dir * (float(i) / 7.0 - 0.5));
  c /= 8.0;
  vec3 split = vec3(at(uv + dir * 0.4).r, c.g, at(uv - dir * 0.4).b);
  return mix(c, split, k) + vec3(pow(1.0 - abs(u_t * 2.0 - 1.0), 6.0) * 0.5);
}`,
  },
  {
    id: 'stretch',
    label: 'Estirar',
    category: 'camera',
    glsl: `vec3 at(vec2 uv) {
  float k = 1.0 + 12.0 * speedOf(u_t);
  float e = expoInOut(u_t);
  vec2 s = vec2(0.5 + (uv.x - 0.5) / k + (u_t < 0.5 ? e : e - 1.0) * 0.6, uv.y);
  return u_t < 0.5 ? from(mirror(s)) : to(mirror(s));
}
vec3 transition(vec2 uv) {
  float v = speedOf(u_t);
  vec3 c = vec3(0.0);
  for (int i = 0; i < 10; i++) c += at(uv + vec2((float(i) / 9.0 - 0.5) * 0.15 * v, 0.0));
  return c / 10.0 * (1.0 + 0.3 * v);
}`,
  },
  {
    id: 'pop',
    label: 'Rebote',
    category: 'camera',
    thumbAt: 0.6,
    glsl: `float backOut(float t) { float c = 2.2; float x = t - 1.0; return 1.0 + (c + 1.0) * x * x * x + c * x * x; }
vec3 transition(vec2 uv) {
  float t = clamp(u_t * 1.15, 0.0, 1.0);
  float z = max(0.001, backOut(t));
  vec2 s = zoomAt(uv, z);
  float inB = inside(s);
  // Sombra del cuadro que entra sobre el A, que se aleja y oscurece.
  vec2 sh = zoomAt(uv - vec2(0.0, -0.02), z * 1.02);
  float shadow = (1.0 - inB) * inside(sh) * 0.5;
  vec3 a = from(zoomAt(uv, 1.0 + 0.15 * t)) * (1.0 - 0.45 * t) * (1.0 - shadow);
  return mix(a, to(s), inB);
}`,
  },

  // ── 3D ──
  {
    id: 'cube',
    label: 'Cubo',
    category: '3d',
    popular: true,
    glsl: `vec3 transition(vec2 uv) {
  float e = cubicInOut(u_t);
  float th = e * PI * 0.5;
  float c = cos(th); float sn = sin(th);
  float f = 2.2;
  vec2 s = uv * 2.0 - 1.0;
  vec3 ro = vec3(0.0, 0.0, -1.0 - f - bump(u_t) * 0.35);
  vec3 rd = vec3(s, f);
  vec3 o = vec3(c * ro.x - sn * ro.z, ro.y, sn * ro.x + c * ro.z);
  vec3 d = vec3(c * rd.x - sn * rd.z, rd.y, sn * rd.x + c * rd.z);
  float best = 1e9;
  vec3 col = vec3(0.02 + 0.05 * uv.y);
  if (o.z < -1.0 && abs(d.z) > 1e-4) {
    float t = (-1.0 - o.z) / d.z; vec3 h = o + d * t;
    if (t > 0.0 && abs(h.x) <= 1.0 && abs(h.y) <= 1.0) { best = t; col = from(h.xy * 0.5 + 0.5) * (0.35 + 0.65 * c); }
  }
  if (o.x > 1.0 && abs(d.x) > 1e-4) {
    float t = (1.0 - o.x) / d.x; vec3 h = o + d * t;
    if (t > 0.0 && t < best && abs(h.z) <= 1.0 && abs(h.y) <= 1.0) { col = to(vec2(h.z, h.y) * 0.5 + 0.5) * (0.35 + 0.65 * sn); }
  }
  return col;
}`,
  },
  {
    id: 'flip',
    label: 'Voltear',
    category: '3d',
    thumbAt: 0.3,
    glsl: `vec3 transition(vec2 uv) {
  float e = cubicInOut(u_t);
  float th = e * PI;
  float c = cos(th); float sn = sin(th);
  float f = 2.5;
  vec2 s = uv * 2.0 - 1.0;
  vec3 ro = vec3(0.0, 0.0, -f - bump(u_t) * 0.4);
  vec3 rd = vec3(s, f);
  vec3 o = vec3(c * ro.x - sn * ro.z, ro.y, sn * ro.x + c * ro.z);
  vec3 d = vec3(c * rd.x - sn * rd.z, rd.y, sn * rd.x + c * rd.z);
  vec3 col = vec3(0.02 + 0.05 * uv.y);
  if (abs(d.z) > 1e-4) {
    float t = -o.z / d.z; vec3 h = o + d * t;
    if (t > 0.0 && abs(h.x) <= 1.0 && abs(h.y) <= 1.0) {
      float light = 0.4 + 0.6 * abs(c);
      col = (o.z < 0.0 ? from(h.xy * 0.5 + 0.5) : to(vec2(-h.x, h.y) * 0.5 + 0.5)) * light;
    }
  }
  return col;
}`,
  },
  {
    id: 'door',
    label: 'Puerta',
    category: '3d',
    glsl: `vec3 transition(vec2 uv) {
  float e = cubicInOut(u_t);
  float a = e * PI * 0.5;
  float f = 2.5;
  vec2 s = uv * 2.0 - 1.0;
  vec3 ro = vec3(0.0, 0.0, -f);
  vec3 rd = vec3(s, f);
  // Detrás: el B se acerca y se ilumina.
  vec3 col = to(zoomAt(uv, 0.85 + 0.15 * e)) * (0.4 + 0.6 * e);
  float best = 1e9;
  for (int k = 0; k < 2; k++) {
    float side = k == 0 ? -1.0 : 1.0;
    vec3 hinge = vec3(side, 0.0, 0.0);
    vec3 dir = vec3(-side * cos(a), 0.0, -sin(a));
    vec3 n = normalize(vec3(-dir.z, 0.0, dir.x));
    float dn = dot(rd, n);
    if (abs(dn) < 1e-4) continue;
    float t = dot(hinge - ro, n) / dn;
    vec3 h = ro + rd * t;
    float u = dot(h - hinge, dir);
    if (t > 0.0 && t < best && u >= 0.0 && u <= 1.0 && abs(h.y) <= 1.0) {
      best = t;
      float x = side < 0.0 ? u * 0.5 : 1.0 - u * 0.5;
      col = from(vec2(x, h.y * 0.5 + 0.5)) * (0.35 + 0.65 * cos(a));
    }
  }
  return col;
}`,
  },
  {
    id: 'page',
    label: 'Pasar página',
    category: '3d',
    popular: true,
    glsl: `vec3 transition(vec2 uv) {
  vec2 dir = normalize(vec2(1.0, 0.35));
  vec2 p = uv - 0.5;
  float d = dot(p, dir);
  float xf = mix(0.75, -0.75, cubicInOut(u_t));
  if (d > xf) {
    // Ya pasó: se ve el B, con la sombra de la hoja cerca del pliegue.
    return to(uv) * (0.55 + 0.45 * smoothstep(0.0, 0.18, d - xf));
  }
  vec2 m = uv + 2.0 * (xf - d) * dir;
  if (inside(m) > 0.5) {
    // Reverso de la hoja doblada: papel claro con el A apenas visible.
    float shade = 0.75 + 0.25 * smoothstep(0.0, 0.25, xf - d);
    return mix(from(m), vec3(0.93), 0.78) * shade;
  }
  return from(uv) * (0.8 + 0.2 * smoothstep(0.0, 0.06, xf - d));
}`,
  },
  {
    id: 'mosaic',
    label: 'Mosaico',
    category: '3d',
    glsl: `vec3 transition(vec2 uv) {
  vec2 n = vec2(8.0, 5.0);
  vec2 cell = floor(uv * n);
  vec2 lc = fract(uv * n) * 2.0 - 1.0;
  float delay = (cell.x / n.x + (n.y - 1.0 - cell.y) / n.y) * 0.5;
  float tp = clamp((u_t * 1.6 - delay * 0.6), 0.0, 1.0);
  float c = cos(cubicInOut(tp) * PI);
  float w = max(abs(c), 0.001);
  if (abs(lc.x) > w) return mix(from(uv), to(uv), tp) * 0.18;
  // Del frente se ve el A; del reverso, el B (sin quedar al revés).
  vec2 local = vec2(lc.x / w, lc.y);
  vec2 s = (cell + local * 0.5 + 0.5) / n;
  return (c > 0.0 ? from(s) : to(s)) * (0.45 + 0.55 * w);
}`,
  },
  {
    id: 'tv-off',
    label: 'TV apagada',
    category: '3d',
    thumbAt: 0.35,
    glsl: `vec3 transition(vec2 uv) {
  float q = u_t < 0.5 ? u_t * 2.0 : (1.0 - u_t) * 2.0;
  float sy = max(1.0 - smoothstep(0.0, 0.7, q), 0.006);
  float sx = max(1.0 - smoothstep(0.65, 1.0, q), 0.004);
  vec2 s = (uv - 0.5) / vec2(sx, sy) + 0.5;
  float on = inside(s);
  vec3 c = u_t < 0.5 ? from(s) : to(s);
  c = c * (1.0 + q * 2.5) + vec3(q * q * 0.8);
  c *= 0.9 + 0.1 * sin(uv.y * u_res.y * 1.5);
  vec2 g = centered(uv);
  float spot = exp(-dot(g, g) * 400.0) * smoothstep(0.85, 1.0, q);
  return c * on + vec3(spot);
}`,
  },

  // ── Formas ──
  { id: 'wipe', label: 'Barrido →', category: 'shape', glsl: wipe('uv.x') },
  { id: 'wipe-left', label: 'Barrido ←', category: 'shape', glsl: wipe('1.0 - uv.x') },
  { id: 'wipe-up', label: 'Barrido ↑', category: 'shape', glsl: wipe('uv.y') },
  { id: 'wipe-down', label: 'Barrido ↓', category: 'shape', glsl: wipe('1.0 - uv.y') },
  { id: 'diagonal', label: 'Diagonal', category: 'shape', glsl: wipe('(uv.x + 1.0 - uv.y) * 0.5') },
  { id: 'circle-open', label: 'Círculo', category: 'shape', popular: true, glsl: shape('length(centered(uv))', 'maxRadius()') },
  { id: 'circle-close', label: 'Cerrar círculo', category: 'shape', glsl: shape('length(centered(uv))', 'maxRadius()', true) },
  {
    id: 'diamond',
    label: 'Diamante',
    category: 'shape',
    glsl: shape('abs(centered(uv).x) + abs(centered(uv).y)', '(aspect() * 0.5 + 0.5)'),
  },
  {
    id: 'heart',
    label: 'Corazón',
    category: 'shape',
    glsl: `vec3 transition(vec2 uv) {
  float e = cubicInOut(u_t);
  vec2 q = centered(uv) / max(e * 3.2, 0.001);
  q.y = q.y * 1.1 + 0.25;
  float x2 = q.x * q.x;
  float a = x2 + q.y * q.y - 1.0; // pow() con base negativa no está definido en GLSL
  float h = a * a * a - x2 * q.y * q.y * q.y;
  vec3 c = h < 0.0 ? to(uv) : from(uv);
  return c + vec3(1.0, 0.4, 0.6) * glowEdge(h, 0.03) * 0.6 * bump(u_t);
}`,
  },
  {
    id: 'blinds',
    label: 'Persianas',
    category: 'shape',
    glsl: `vec3 transition(vec2 uv) {
  float f = fract(uv.x * 8.0);
  float e = cubicInOut(clamp(u_t * 1.3 - uv.x * 0.3, 0.0, 1.0));
  return f < e ? to(uv) : from(uv);
}`,
  },
  {
    id: 'blinds-h',
    label: 'Persianas ↕',
    category: 'shape',
    glsl: `vec3 transition(vec2 uv) {
  float f = fract(uv.y * 6.0);
  float e = cubicInOut(clamp(u_t * 1.3 - (1.0 - uv.y) * 0.3, 0.0, 1.0));
  return f < e ? to(uv) : from(uv);
}`,
  },
  {
    id: 'curtain',
    label: 'Cortina',
    category: 'shape',
    glsl: `vec3 transition(vec2 uv) {
  float d = abs(uv.x - 0.5) * 2.0;
  float e = cubicInOut(u_t);
  return mix(to(uv), from(uv), smoothstep(e - 0.02, e + 0.02, d)) + vec3(glowEdge(d - e, 0.02) * 0.5 * bump(u_t));
}`,
  },
  {
    id: 'split',
    label: 'Abrir',
    category: 'shape',
    glsl: `vec3 transition(vec2 uv) {
  float h = expoInOut(u_t) * 0.5;
  vec3 b = to(zoomAt(uv, 1.15 - 0.15 * u_t));
  if (uv.y > 0.5) { vec2 a = vec2(uv.x, uv.y - h); return a.y >= 0.5 ? from(a) : b; }
  vec2 c = vec2(uv.x, uv.y + h);
  return c.y < 0.5 ? from(c) : b;
}`,
  },
  {
    id: 'strips',
    label: 'Tiras',
    category: 'shape',
    glsl: `vec3 at(vec2 uv) {
  float col = floor(uv.x * 3.0);
  float dirY = mod(col, 2.0) < 0.5 ? 1.0 : -1.0;
  float e = expoInOut(clamp(u_t * 1.25 - col * 0.1, 0.0, 1.0));
  vec2 a = uv + vec2(0.0, dirY * e);
  return inside(a) > 0.5 ? from(a) : to(a - vec2(0.0, dirY));
}
vec3 transition(vec2 uv) {
  float v = speedOf(u_t);
  vec3 c = vec3(0.0);
  for (int i = 0; i < 10; i++) c += at(uv + vec2(0.0, (float(i) / 9.0 - 0.5) * 0.2 * v));
  return c / 10.0;
}`,
  },
  {
    id: 'clock',
    label: 'Reloj',
    category: 'shape',
    glsl: `vec3 transition(vec2 uv) {
  vec2 q = centered(uv);
  float a = fract(atan(q.x, q.y) / (2.0 * PI) + 1.0);
  float e = cubicInOut(u_t);
  return mix(to(uv), from(uv), smoothstep(e - 0.005, e + 0.005, a));
}`,
  },
  {
    id: 'squares',
    label: 'Cuadros',
    category: 'shape',
    glsl: `vec3 transition(vec2 uv) {
  vec2 cell = floor(uv * vec2(10.0, 6.0));
  float h = hash2(cell);
  float tp = clamp((u_t * 1.4 - h * 0.4) / 1.0, 0.0, 1.0);
  vec2 lc = fract(uv * vec2(10.0, 6.0)) - 0.5;
  float sz = cubicInOut(tp) * 0.52;
  return max(abs(lc.x), abs(lc.y)) < sz ? to(uv) : from(uv);
}`,
  },
  {
    id: 'ink',
    label: 'Tinta',
    category: 'shape',
    popular: true,
    glsl: `vec3 transition(vec2 uv) {
  vec2 q = centered(uv);
  float n = fbm(q * 3.0) * 0.55 + length(q) / maxRadius() * 0.45;
  float e = cubicInOut(u_t) * 1.15 - 0.05;
  float m = smoothstep(e - 0.015, e + 0.015, n);
  vec3 c = mix(to(uv), from(uv), m);
  float edge = glowEdge(n - e - 0.02, 0.03);
  return mix(c, vec3(0.02), edge * 0.85 * bump(u_t));
}`,
  },

  // ── Efectos ──
  {
    id: 'glitch',
    label: 'Glitch',
    category: 'fx',
    popular: true,
    glsl: `vec3 transition(vec2 uv) {
  float k = bump(u_t);
  float st = floor(u_t * 24.0);
  float band = floor(uv.y * 18.0);
  float on = step(0.45, hash(band + st * 1.7));
  float j = (hash(band * 3.1 + st) - 0.5) * 0.35 * k * on;
  // Bloques grandes que saltan.
  vec2 blk = floor(uv * vec2(6.0, 4.0));
  vec2 bj = (vec2(hash2(blk + st), hash2(blk - st)) - 0.5) * 0.12 * k * step(0.75, hash2(blk * 1.3 + st));
  vec2 s = vec2(uv.x + j, uv.y) + bj;
  float o = 0.03 * k;
  float m = step(0.5, u_t + (hash(st) - 0.5) * 0.3 * k);
  vec3 a = vec3(from(s + vec2(o, 0.0)).r, from(s).g, from(s - vec2(o, 0.0)).b);
  vec3 b = vec3(to(s + vec2(o, 0.0)).r, to(s).g, to(s - vec2(o, 0.0)).b);
  vec3 c = mix(a, b, m);
  c *= 1.0 - 0.18 * k * (0.5 + 0.5 * sin(uv.y * u_res.y * 2.0));
  c = mix(c, 1.0 - c, step(0.9, hash(st * 7.7)) * step(0.7, k));
  return c + (hash2(uv * u_res + st) - 0.5) * 0.15 * k * k;
}`,
  },
  {
    id: 'rgb',
    label: 'RGB',
    category: 'fx',
    glsl: `vec3 transition(vec2 uv) {
  float k = bump(u_t);
  vec2 d = centered(uv) * 0.12 * k;
  vec2 z = zoomAt(uv, 1.0 + 0.1 * k);
  vec3 a = vec3(from(z + d).r, from(z).g, from(z - d).b);
  vec3 b = vec3(to(z + d).r, to(z).g, to(z - d).b);
  return mix(a, b, smoothstep(0.35, 0.65, u_t)) * (1.0 + 0.3 * k);
}`,
  },
  {
    id: 'pixel',
    label: 'Pixelar',
    category: 'fx',
    glsl: `vec3 transition(vec2 uv) {
  float k = bump(u_t);
  float size = 1.0 + floor(k * 8.0) / 8.0 * u_res.x * 0.05;
  vec2 cells = u_res / size;
  vec2 s = (floor(uv * cells) + 0.5) / cells;
  return mix(from(s), to(s), step(0.5, u_t));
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
  float k = bump(u_t);
  vec2 off = dir * sin(r * 45.0 - u_t * 30.0) * 0.03 * k;
  vec2 s = mirror(uv + off / vec2(aspect(), 1.0));
  vec3 c = mix(from(s), to(s), smoothstep(0.3, 0.7, u_t));
  return c + vec3(0.25) * max(0.0, sin(r * 45.0 - u_t * 30.0)) * k * 0.4;
}`,
  },
  {
    id: 'lens',
    label: 'Zoom radial',
    category: 'fx',
    glsl: `vec3 transition(vec2 uv) {
  float k = speedOf(u_t) * 0.35 + bump(u_t) * 0.1;
  vec3 a = vec3(0.0); vec3 b = vec3(0.0);
  for (int i = 0; i < 10; i++) {
    vec2 s = (uv - 0.5) * (1.0 - k * float(i) / 9.0) + 0.5;
    a += from(s); b += to(s);
  }
  return mix(a, b, smoothstep(0.4, 0.6, u_t)) / 10.0 * (1.0 + 0.3 * bump(u_t));
}`,
  },
  {
    id: 'light-sweep',
    label: 'Barrido de luz',
    category: 'fx',
    popular: true,
    glsl: `vec3 transition(vec2 uv) {
  float x = (uv.x + (1.0 - uv.y) * 0.4) / 1.4;
  float e = mix(-0.2, 1.2, cubicInOut(u_t));
  vec3 c = x < e ? to(uv) : from(uv);
  float g = glowEdge(x - e, 0.06);
  float g2 = glowEdge(x - e, 0.2);
  return c + vec3(1.0, 0.95, 0.85) * (g * 1.2 + g2 * 0.35) * bump(u_t);
}`,
  },
  {
    id: 'wind',
    label: 'Viento',
    category: 'fx',
    glsl: `vec3 transition(vec2 uv) {
  float row = floor(uv.y * 60.0);
  float r = hash(row) * 0.5;
  float e = clamp(u_t * 1.5 - r, 0.0, 1.0);
  float x = uv.x - e * e * 1.2;
  float streak = smoothstep(0.0, 0.25, e) * (1.0 - smoothstep(0.75, 1.0, e));
  vec3 a = from(vec2(clamp(x, 0.0, 1.0), uv.y));
  vec3 c = x < 0.0 ? to(uv) : mix(a, a * 1.6, streak * 0.5);
  return mix(c, to(uv), smoothstep(0.8, 1.0, u_t));
}`,
  },
  {
    id: 'kaleido',
    label: 'Caleidoscopio',
    category: 'fx',
    glsl: `vec3 transition(vec2 uv) {
  float k = bump(u_t);
  vec2 q = centered(uv);
  float a = atan(q.y, q.x) + u_t * 2.0;
  float r = length(q);
  float seg = PI / 4.0;
  float b = abs(mod(a, seg * 2.0) - seg);
  vec2 kq = vec2(cos(b), sin(b)) * r;
  vec2 s = mirror(mix(q, kq, k) / vec2(aspect(), 1.0) + 0.5);
  return mix(from(s), to(s), smoothstep(0.4, 0.6, u_t));
}`,
  },
  {
    id: 'film',
    label: 'Película',
    category: 'fx',
    glsl: `vec3 transition(vec2 uv) {
  float e = expoInOut(u_t);
  float y = uv.y + e;
  vec2 a = vec2(uv.x, fract(y));
  float v = speedOf(u_t);
  vec3 c = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float yy = y + (float(i) / 7.0 - 0.5) * 0.15 * v;
    vec2 s = vec2(uv.x, fract(yy));
    c += yy < 1.0 ? from(s) : to(s);
  }
  c /= 8.0;
  float k = bump(u_t);
  float f = fract(y);
  float bar = (1.0 - smoothstep(0.0, 0.03, min(f, 1.0 - f))) * k;
  float side = step(0.45, abs(uv.x - 0.5)) * k;
  float hole = step(0.5, fract(y * 9.0)) * step(abs(abs(uv.x - 0.5) - 0.475), 0.012);
  c = mix(c, vec3(0.0), bar);
  return mix(c, mix(vec3(0.0), vec3(0.85), hole), side);
}`,
  },
];

/**
 * Transiciones que son la misma con otra dirección: en la galería se ven como una sola tarjeta
 * y la dirección se elige aparte. La primera de cada grupo es la que se pone al tocar la tarjeta.
 */
export const TRANSITION_GROUPS: { id: string; label: string; option: string; members: { id: TransitionType; label: string }[] }[] = [
  {
    id: 'push',
    label: 'Empujar',
    option: 'Dirección',
    members: [
      { id: 'slide', label: '←' },
      { id: 'push-right', label: '→' },
      { id: 'push-up', label: '↑' },
      { id: 'push-down', label: '↓' },
    ],
  },
  {
    id: 'whip',
    label: 'Latigazo',
    option: 'Dirección',
    members: [
      { id: 'whip', label: '←' },
      { id: 'whip-right', label: '→' },
      { id: 'whip-up', label: '↑' },
      { id: 'whip-down', label: '↓' },
    ],
  },
  {
    id: 'wipe',
    label: 'Barrido',
    option: 'Dirección',
    members: [
      { id: 'wipe', label: '→' },
      { id: 'wipe-left', label: '←' },
      { id: 'wipe-up', label: '↑' },
      { id: 'wipe-down', label: '↓' },
    ],
  },
  {
    id: 'blinds',
    label: 'Persianas',
    option: 'Dirección',
    members: [
      { id: 'blinds', label: 'Verticales' },
      { id: 'blinds-h', label: 'Horizontales' },
    ],
  },
  {
    id: 'circle',
    label: 'Círculo',
    option: 'Sentido',
    members: [
      { id: 'circle-open', label: 'Abrir' },
      { id: 'circle-close', label: 'Cerrar' },
    ],
  },
];

const GROUP_OF = new Map(TRANSITION_GROUPS.flatMap((g) => g.members.map((m) => [m.id, g] as const)));
/** Grupo de direcciones al que pertenece una transición (si tiene). */
export const transitionGroup = (id: TransitionType) => GROUP_OF.get(id);

/** Tarjetas de la galería: una por transición, salvo las de un grupo, que van juntas en la primera. */
export const TRANSITION_CARDS: (TransitionDef & { members?: TransitionType[] })[] = TRANSITIONS.flatMap((t) => {
  const g = GROUP_OF.get(t.id);
  if (!g) return [t];
  if (g.members[0].id !== t.id) return [];
  return [{ ...t, label: g.label, members: g.members.map((m) => m.id) }];
});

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
