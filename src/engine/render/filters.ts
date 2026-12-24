// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Filtros de color por clip. Se aplican con WebGL (la tarjeta gráfica): procesar cada píxel con
 * Canvas 2D en JavaScript sería demasiado lento para un teléfono, y Safari no soporta
 * `ctx.filter`. Si WebGL no está disponible, el video se ve sin filtro.
 */
import { chromaUniforms, hasChroma, type ChromaKey } from './chroma';
import { uploadTexture, type TextureSize } from './glUpload';

export interface FilterSettings {
  preset: FilterPresetId;
  /** Fuerza del preajuste, 0–1 (sin definir = 1). */
  amount?: number;
  /** Ajustes de -1 a 1 (0 = sin cambio), se suman al preajuste. */
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
  /** Ajustes personalizados agregados después (sin definir = 0). */
  tint?: number; // verde (−) ↔ magenta (+)
  hue?: number; // −1 a 1 = ±180°
  highlights?: number; // −1 a 1
  shadows?: number; // −1 a 1
  fade?: number; // 0 a 1
  vignette?: number; // 0 a 1
  sharpen?: number; // 0 a 1
  grain?: number; // 0 a 1
}

/** Ajustes personalizados (todo menos el preajuste y su intensidad). */
export type FilterAdjustKey =
  | 'brightness'
  | 'contrast'
  | 'saturation'
  | 'temperature'
  | 'tint'
  | 'hue'
  | 'highlights'
  | 'shadows'
  | 'fade'
  | 'vignette'
  | 'sharpen'
  | 'grain';

export const FILTER_ADJUST_KEYS: FilterAdjustKey[] = [
  'brightness',
  'contrast',
  'saturation',
  'temperature',
  'tint',
  'hue',
  'highlights',
  'shadows',
  'fade',
  'vignette',
  'sharpen',
  'grain',
];

export const adjustValue = (f: FilterSettings, key: FilterAdjustKey): number => f[key] ?? 0;

export const NEUTRAL_FILTER: FilterSettings = {
  preset: 'none',
  brightness: 0,
  contrast: 0,
  saturation: 0,
  temperature: 0,
};

type Vec3 = [number, number, number];

interface Params {
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
  fade: number;
  sepia: number;
  vignette: number;
  /** Giro del tono, -1 a 1 (= ±180°). */
  hue: number;
  /** Tinte que se suma a toda la imagen (RGB, -1 a 1). */
  tint: Vec3;
  /** Tinte de las sombras y de las luces (virado partido, RGB -1 a 1). */
  shadowTint: Vec3;
  highlightTint: Vec3;
  /** Ajustes que solo vienen de la persona (los preajustes no los usan). */
  tintGM: number;
  shadows: number;
  highlights: number;
  sharpen: number;
  grain: number;
}

const ZERO: Params = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  temperature: 0,
  fade: 0,
  sepia: 0,
  vignette: 0,
  hue: 0,
  tint: [0, 0, 0],
  shadowTint: [0, 0, 0],
  highlightTint: [0, 0, 0],
  tintGM: 0,
  shadows: 0,
  highlights: 0,
  sharpen: 0,
  grain: 0,
};

export type FilterCategory = 'natural' | 'warm' | 'cool' | 'cinema' | 'retro' | 'bw' | 'creative';

export const FILTER_CATEGORIES: { id: FilterCategory; label: string }[] = [
  { id: 'natural', label: 'Natural' },
  { id: 'warm', label: 'Cálidos' },
  { id: 'cool', label: 'Fríos' },
  { id: 'cinema', label: 'Cine' },
  { id: 'retro', label: 'Retro' },
  { id: 'bw', label: 'B/N' },
  { id: 'creative', label: 'Creativos' },
];

const TEAL: Vec3 = [-0.6, 0.15, 0.5];
const ORANGE: Vec3 = [0.6, 0.2, -0.5];

/** Preajustes. Los identificadores se guardan con el clip: no cambiar los existentes. */
const PRESETS = [
  { id: 'none', label: 'Original', category: 'natural', params: {} },
  { id: 'vivid', label: 'Vívido', category: 'natural', params: { saturation: 0.45, contrast: 0.15 } },
  { id: 'clear', label: 'Nítido', category: 'natural', params: { contrast: 0.22, saturation: 0.12, brightness: 0.03 } },
  { id: 'pop', label: 'Pop', category: 'natural', params: { saturation: 0.7, contrast: 0.22, brightness: 0.02 } },
  { id: 'fresh', label: 'Fresco', category: 'natural', params: { temperature: -0.2, saturation: 0.2, brightness: 0.06 } },
  { id: 'sunny', label: 'Soleado', category: 'natural', params: { temperature: 0.35, brightness: 0.08, saturation: 0.15 } },
  { id: 'matte', label: 'Mate', category: 'natural', params: { fade: 0.6, contrast: -0.1 } },
  { id: 'soft', label: 'Suave', category: 'natural', params: { fade: 0.35, brightness: 0.05, contrast: -0.12, saturation: -0.1 } },

  { id: 'warm', label: 'Cálido', category: 'warm', params: { temperature: 0.6, saturation: 0.1 } },
  { id: 'golden', label: 'Dorado', category: 'warm', params: { temperature: 0.55, saturation: 0.2, highlightTint: [0.5, 0.35, -0.3] } },
  { id: 'sunset', label: 'Atardecer', category: 'warm', params: { temperature: 0.7, tint: [0.3, 0, 0], shadowTint: [0.2, -0.2, 0.35], saturation: 0.15 } },
  { id: 'peach', label: 'Durazno', category: 'warm', params: { temperature: 0.3, tint: [0.35, 0.05, 0.1], fade: 0.3 } },
  { id: 'autumn', label: 'Otoño', category: 'warm', params: { temperature: 0.5, saturation: -0.1, sepia: 0.2, contrast: 0.12 } },
  { id: 'amber', label: 'Ámbar', category: 'warm', params: { sepia: 0.4, temperature: 0.4, contrast: 0.08 } },

  { id: 'cool', label: 'Frío', category: 'cool', params: { temperature: -0.6, contrast: 0.05 } },
  { id: 'ice', label: 'Hielo', category: 'cool', params: { temperature: -0.85, brightness: 0.06, saturation: -0.25 } },
  { id: 'ocean', label: 'Océano', category: 'cool', params: { temperature: -0.45, tint: [-0.3, 0.15, 0.3], saturation: 0.1 } },
  { id: 'night', label: 'Noche', category: 'cool', params: { brightness: -0.15, temperature: -0.6, contrast: 0.2, vignette: 0.6 } },
  { id: 'mint', label: 'Menta', category: 'cool', params: { tint: [-0.2, 0.3, 0.15], fade: 0.25 } },
  { id: 'winter', label: 'Invierno', category: 'cool', params: { temperature: -0.4, saturation: -0.45, fade: 0.4 } },

  { id: 'drama', label: 'Drama', category: 'cinema', params: { contrast: 0.45, saturation: -0.3, vignette: 0.8, brightness: -0.05 } },
  { id: 'teal-orange', label: 'Cine', category: 'cinema', params: { contrast: 0.2, shadowTint: TEAL, highlightTint: ORANGE } },
  { id: 'blockbuster', label: 'Taquillero', category: 'cinema', params: { contrast: 0.35, saturation: 0.1, shadowTint: [-0.8, 0.2, 0.7], highlightTint: [0.7, 0.3, -0.6], vignette: 0.3 } },
  { id: 'moody', label: 'Melancólico', category: 'cinema', params: { saturation: -0.35, shadowTint: [-0.2, 0, 0.45], vignette: 0.5, brightness: -0.05 } },
  { id: 'bleach', label: 'Lavado', category: 'cinema', params: { saturation: -0.5, contrast: 0.4 } },
  { id: 'western', label: 'Western', category: 'cinema', params: { sepia: 0.35, temperature: 0.5, contrast: 0.25, vignette: 0.45 } },
  { id: 'scifi', label: 'Ciencia ficción', category: 'cinema', params: { contrast: 0.2, shadowTint: [-0.3, 0.45, 0.1], highlightTint: [-0.3, 0.25, 0.5], saturation: -0.1 } },

  { id: 'vintage', label: 'Vintage', category: 'retro', params: { sepia: 0.55, fade: 0.5, contrast: -0.1, vignette: 0.5 } },
  { id: 'fade', label: 'Desvanecido', category: 'retro', params: { fade: 0.8, saturation: -0.25, contrast: -0.15 } },
  { id: 'polaroid', label: 'Polaroid', category: 'retro', params: { fade: 0.5, temperature: 0.25, tint: [0, 0.1, -0.05], vignette: 0.3 } },
  { id: 'seventies', label: 'Años 70', category: 'retro', params: { sepia: 0.3, temperature: 0.45, saturation: 0.2, fade: 0.3 } },
  { id: 'film', label: 'Película', category: 'retro', params: { temperature: 0.2, contrast: 0.15, saturation: 0.2, highlightTint: [0.3, 0.3, -0.2] } },
  { id: 'lomo', label: 'Lomo', category: 'retro', params: { contrast: 0.4, saturation: 0.35, vignette: 1 } },
  { id: 'faded-blue', label: 'Recuerdo', category: 'retro', params: { fade: 0.7, shadowTint: [-0.2, 0, 0.4], saturation: -0.2 } },

  { id: 'bw', label: 'B/N', category: 'bw', params: { saturation: -1, contrast: 0.2 } },
  { id: 'noir', label: 'Noir', category: 'bw', params: { saturation: -1, contrast: 0.6, vignette: 0.7, brightness: -0.05 } },
  { id: 'silver', label: 'Plata', category: 'bw', params: { saturation: -1, contrast: -0.1, fade: 0.3, brightness: 0.05 } },
  { id: 'sepia', label: 'Sepia', category: 'bw', params: { sepia: 1, contrast: 0.05 } },
  { id: 'selenium', label: 'Selenio', category: 'bw', params: { saturation: -1, tint: [0.15, -0.05, 0.2], contrast: 0.15 } },
  { id: 'high-key', label: 'B/N luminoso', category: 'bw', params: { saturation: -1, brightness: 0.2, contrast: 0.2 } },

  { id: 'neon', label: 'Neón', category: 'creative', params: { saturation: 0.8, contrast: 0.3, shadowTint: [0.5, -0.2, 0.6], highlightTint: [-0.3, 0.4, 0.5] } },
  { id: 'dream', label: 'Sueño', category: 'creative', params: { fade: 0.5, brightness: 0.1, tint: [0.25, 0, 0.2], saturation: -0.1 } },
  { id: 'cyberpunk', label: 'Cyberpunk', category: 'creative', params: { contrast: 0.3, saturation: 0.3, shadowTint: [0.4, -0.3, 0.7], highlightTint: [-0.4, 0.4, 0.6] } },
  { id: 'toxic', label: 'Tóxico', category: 'creative', params: { hue: 0.25, saturation: 0.4 } },
  { id: 'psychedelic', label: 'Psicodélico', category: 'creative', params: { hue: 0.5, saturation: 0.5, contrast: 0.1 } },
  { id: 'duotone', label: 'Bicolor', category: 'creative', params: { saturation: -1, contrast: 0.2, shadowTint: [-0.3, -0.2, 0.9], highlightTint: [0.9, 0.1, 0.3] } },
] as const satisfies readonly { id: string; label: string; category: FilterCategory; params: Partial<Params> }[];

export type FilterPresetId = (typeof PRESETS)[number]['id'];

export const FILTER_PRESETS: { id: FilterPresetId; label: string; category: FilterCategory; params: Partial<Params> }[] =
  PRESETS as unknown as { id: FilterPresetId; label: string; category: FilterCategory; params: Partial<Params> }[];

export function isNeutralFilter(f: FilterSettings | undefined | null): boolean {
  return (
    !f ||
    ((f.preset === 'none' || (f.amount ?? 1) === 0) && FILTER_ADJUST_KEYS.every((k) => adjustValue(f, k) === 0))
  );
}

const scale3 = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];

function paramsOf(f: FilterSettings): Params {
  const preset = FILTER_PRESETS.find((p) => p.id === f.preset)?.params ?? {};
  const k = Math.max(0, Math.min(1, f.amount ?? 1));
  const p = { ...ZERO, ...preset };
  return {
    brightness: p.brightness * k + f.brightness,
    contrast: p.contrast * k + f.contrast,
    saturation: Math.max(-1, p.saturation * k + f.saturation),
    temperature: p.temperature * k + f.temperature,
    fade: Math.min(1.5, p.fade * k + (f.fade ?? 0)),
    sepia: p.sepia * k,
    vignette: Math.min(1.5, p.vignette * k + (f.vignette ?? 0)),
    hue: p.hue * k + (f.hue ?? 0),
    tint: scale3(p.tint, k),
    shadowTint: scale3(p.shadowTint, k),
    highlightTint: scale3(p.highlightTint, k),
    tintGM: f.tint ?? 0,
    shadows: f.shadows ?? 0,
    highlights: f.highlights ?? 0,
    sharpen: f.sharpen ?? 0,
    grain: f.grain ?? 0,
  };
}

const VERTEX = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAGMENT = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D u_tex;
uniform vec4 u_rect;
uniform float u_bright, u_contrast, u_sat, u_temp, u_fade, u_sepia, u_vignette, u_hue;
uniform vec3 u_tint, u_shadows, u_highlights;
uniform float u_tintGM, u_shLevel, u_hiLevel, u_sharpen, u_grain, u_seed;
uniform vec2 u_texel;
// Chroma key: color (Y, Cb, Cr), su dirección, y (peso del brillo, escala, reflejo, activo)
uniform vec3 u_key;
uniform vec2 u_keyDir, u_keyEdge;
uniform vec4 u_keyOpts;
varying vec2 v_uv;
vec3 toYcc(vec3 c) {
  return vec3(dot(c, vec3(0.299, 0.587, 0.114)),
              dot(c, vec3(-0.168736, -0.331264, 0.5)),
              dot(c, vec3(0.5, -0.418688, -0.081312)));
}
float keyDistance(vec2 uv) {
  vec3 d = toYcc(texture2D(u_tex, uv).rgb) - u_key;
  d.x *= u_keyOpts.x;
  return length(d) / u_keyOpts.y;
}
void main() {
  vec2 uv = u_rect.xy + v_uv * u_rect.zw;
  vec4 src = texture2D(u_tex, uv);
  vec3 col = src.rgb;
  if (u_sharpen > 0.0) {
    // Nitidez: realza la diferencia con los 4 vecinos
    vec3 n = texture2D(u_tex, uv + vec2(0.0, u_texel.y)).rgb + texture2D(u_tex, uv - vec2(0.0, u_texel.y)).rgb
           + texture2D(u_tex, uv + vec2(u_texel.x, 0.0)).rgb + texture2D(u_tex, uv - vec2(u_texel.x, 0.0)).rgb;
    col += (col * 4.0 - n) * u_sharpen * 0.6;
  }
  float alpha = src.a; // conserva la transparencia (PNG en capas)
  if (u_keyOpts.w > 0.5) {
    // Promedio con los vecinos: el color del video viene a media resolución y con ruido
    float d = (keyDistance(uv) * 2.0
            + keyDistance(uv + vec2(u_texel.x, 0.0)) + keyDistance(uv - vec2(u_texel.x, 0.0))
            + keyDistance(uv + vec2(0.0, u_texel.y)) + keyDistance(uv - vec2(0.0, u_texel.y))) / 6.0;
    alpha *= smoothstep(u_keyEdge.x, u_keyEdge.y, d);
    // Reflejo: se resta el tono quitado solo a los colores que se le parecen
    vec2 c = toYcc(col).yz;
    float along = dot(c, u_keyDir);
    float across = abs(c.x * u_keyDir.y - c.y * u_keyDir.x);
    vec2 less = u_keyDir * max(0.0, along - across) * u_keyOpts.z;
    col -= vec3(1.402 * less.y, -0.344136 * less.x - 0.714136 * less.y, 1.772 * less.x);
  }
  col += u_bright * 0.35;
  col = (col - 0.5) * (1.0 + u_contrast) + 0.5;
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, 1.0 + u_sat);
  if (u_hue != 0.0) {
    // Giro del tono alrededor del eje gris (fórmula de Rodrigues)
    float a = u_hue * 3.14159265;
    vec3 k = vec3(0.57735);
    col = col * cos(a) + cross(k, col) * sin(a) + k * dot(k, col) * (1.0 - cos(a));
  }
  col += u_tint * 0.12;
  col += vec3(u_tintGM * 0.06, -u_tintGM * 0.08, u_tintGM * 0.06);
  float l2 = clamp(dot(col, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
  col += u_shadows * (1.0 - l2) * 0.22 + u_highlights * l2 * 0.22;
  // Sombras y luces: aclarar u oscurecer solo las zonas oscuras o las claras
  col += u_shLevel * (1.0 - l2) * (1.0 - l2) * 0.35 + u_hiLevel * l2 * l2 * 0.35;
  col += vec3(u_temp * 0.09, u_temp * 0.02, -u_temp * 0.09);
  vec3 sep = vec3(dot(col, vec3(0.393, 0.769, 0.189)), dot(col, vec3(0.349, 0.686, 0.168)), dot(col, vec3(0.272, 0.534, 0.131)));
  col = mix(col, sep, u_sepia);
  col = col * (1.0 - u_fade * 0.25) + u_fade * 0.1;
  float d = distance(v_uv, vec2(0.5));
  col *= 1.0 - u_vignette * smoothstep(0.3, 0.8, d);
  if (u_grain > 0.0) {
    float g = fract(sin(dot(floor(v_uv / u_texel) + u_seed, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    col += g * u_grain * 0.18;
  }
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), alpha);
}`;

/** Aplica un filtro a una zona de un lienzo 2D, en el mismo lienzo. */
export class FilterPass {
  private canvas: HTMLCanvasElement | null = null;
  private gl: WebGLRenderingContext | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private texture: WebGLTexture | null = null;
  private size: TextureSize = { w: 0, h: 0 };
  private broken = false;

  /**
   * Filtra el rectángulo (x, y, w, h) de `ctx`. Devuelve false si no se pudo (sin WebGL):
   * en ese caso el cuadro queda sin filtro. Con `chroma`, además vuelve transparente ese color
   * (antes de aplicar el filtro, para que el color elegido sea el del original).
   */
  apply(
    ctx: CanvasRenderingContext2D,
    filter: FilterSettings,
    x: number,
    y: number,
    w: number,
    h: number,
    chroma?: ChromaKey | null,
  ): boolean {
    if (this.broken || w < 2 || h < 2) return false;
    try {
      const gl = this.ensure();
      if (!gl || !this.canvas || gl.isContextLost()) return false;
      const W = ctx.canvas.width;
      const H = ctx.canvas.height;
      const rw = Math.round(w);
      const rh = Math.round(h);
      if (this.canvas.width !== rw || this.canvas.height !== rh) {
        this.canvas.width = rw;
        this.canvas.height = rh;
      }
      gl.viewport(0, 0, rw, rh);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      uploadTexture(gl, this.size, ctx.canvas);

      const p = paramsOf(filter);
      const u = this.uniforms;
      // La textura está invertida en vertical (UNPACK_FLIP_Y): y se cuenta desde abajo.
      gl.uniform4f(u.rect, x / W, 1 - (y + h) / H, w / W, h / H);
      gl.uniform1f(u.bright, p.brightness);
      gl.uniform1f(u.contrast, p.contrast);
      gl.uniform1f(u.sat, p.saturation);
      gl.uniform1f(u.temp, p.temperature);
      gl.uniform1f(u.fade, p.fade);
      gl.uniform1f(u.sepia, p.sepia);
      gl.uniform1f(u.vignette, p.vignette);
      gl.uniform1f(u.hue, p.hue);
      gl.uniform3f(u.tint, ...p.tint);
      gl.uniform3f(u.shadows, ...p.shadowTint);
      gl.uniform3f(u.highlights, ...p.highlightTint);
      gl.uniform1f(u.tintGM, p.tintGM);
      gl.uniform1f(u.shLevel, p.shadows);
      gl.uniform1f(u.hiLevel, p.highlights);
      gl.uniform1f(u.sharpen, p.sharpen);
      gl.uniform1f(u.grain, p.grain);
      gl.uniform1f(u.seed, p.grain > 0 ? Math.floor(Math.random() * 1000) : 0);
      gl.uniform2f(u.texel, 1 / W, 1 / H);
      if (hasChroma(chroma)) {
        const k = chromaUniforms(chroma);
        gl.uniform3f(u.key, ...k.key);
        gl.uniform2f(u.keyDir, ...k.dir);
        gl.uniform2f(u.keyEdge, k.from, k.to);
        gl.uniform4f(u.keyOpts, k.lumaWeight, k.scale, k.spill, 1);
      } else {
        gl.uniform4f(u.keyOpts, 0, 1, 0, 0);
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      // Reemplaza la zona (con transparencia, dibujar encima duplicaría los bordes)
      ctx.clearRect(x, y, w, h);
      ctx.drawImage(this.canvas, x, y, w, h);
      return true;
    } catch (err) {
      console.warn('Filtro no disponible', err);
      this.broken = true;
      return false;
    }
  }

  private ensure(): WebGLRenderingContext | null {
    if (this.gl) return this.gl;
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false, antialias: false });
    if (!gl) {
      this.broken = true;
      return null;
    }
    const compile = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
      return s;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'link');
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this.texture = gl.createTexture();
    this.size = { w: 0, h: 0 };
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    for (const name of ['tex', 'rect', 'bright', 'contrast', 'sat', 'temp', 'fade', 'sepia', 'vignette', 'hue', 'tint', 'shadows', 'highlights', 'tintGM', 'shLevel', 'hiLevel', 'sharpen', 'grain', 'seed', 'texel', 'key', 'keyDir', 'keyEdge', 'keyOpts']) {
      this.uniforms[name] = gl.getUniformLocation(program, `u_${name}`);
    }
    gl.uniform1i(this.uniforms.tex, 0);
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => {
      this.gl = null;
      this.canvas = null;
    });
    this.canvas = canvas;
    this.gl = gl;
    return gl;
  }
}

const passes: Partial<Record<'clip' | 'layer', FilterPass>> = {};

/**
 * Los FilterPass compartidos de la app: uno para los clips (al tamaño del lienzo) y otro para
 * las capas y miniaturas (lienzos chicos). Cada uno tiene su propio contexto WebGL: así la
 * vista previa y cada exportación no crean uno nuevo (Safari limita cuántos puede haber y, al
 * pasarse, pierde los más viejos).
 */
export const sharedFilterPass = (slot: 'clip' | 'layer'): FilterPass => (passes[slot] ??= new FilterPass());

// --- Vistas previas de los filtros ---------------------------------------------------------------

let previewCanvas: HTMLCanvasElement | null = null;

/**
 * Miniatura de un filtro sobre una imagen chica (para la ventana de filtros), como JPEG en data
 * URL. Usa un solo lienzo pequeño que se reutiliza.
 */
export function filterPreview(
  image: CanvasImageSource & { width: number; height: number },
  filter: FilterSettings,
  width = 160,
): string {
  previewCanvas ??= document.createElement('canvas');
  const w = Math.round(width);
  const h = Math.max(1, Math.round((w * image.height) / Math.max(1, image.width)));
  previewCanvas.width = w;
  previewCanvas.height = h;
  const ctx = previewCanvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0, w, h);
  if (!isNeutralFilter(filter)) {
    sharedFilterPass('layer').apply(ctx, filter, 0, 0, w, h);
  }
  return previewCanvas.toDataURL('image/jpeg', 0.8);
}

/** Imagen de ejemplo para las miniaturas cuando el clip todavía no tiene una: un paisaje dibujado. */
export function sampleFilterImage(width = 160, height = 90): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d')!;
  const sky = ctx.createLinearGradient(0, 0, 0, height * 0.7);
  sky.addColorStop(0, '#3b82f6');
  sky.addColorStop(1, '#fbbf24');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(width * 0.7, height * 0.42, height * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#15803d';
  ctx.beginPath();
  ctx.moveTo(0, height * 0.75);
  ctx.quadraticCurveTo(width * 0.3, height * 0.5, width * 0.6, height * 0.72);
  ctx.quadraticCurveTo(width * 0.85, height * 0.6, width, height * 0.7);
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.fill();
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(width * 0.18, height * 0.62, width * 0.12, height * 0.14);
  return c;
}
