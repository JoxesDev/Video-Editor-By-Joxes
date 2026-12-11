// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Filtros de color por clip. Se aplican con WebGL (la tarjeta gráfica): procesar cada píxel con
 * Canvas 2D en JavaScript sería demasiado lento para un teléfono, y Safari no soporta
 * `ctx.filter`. Si WebGL no está disponible, el video se ve sin filtro.
 */

export type FilterPresetId = 'none' | 'vivid' | 'warm' | 'cool' | 'bw' | 'vintage' | 'fade' | 'drama';

export interface FilterSettings {
  preset: FilterPresetId;
  /** Ajustes de -1 a 1 (0 = sin cambio), se suman al preajuste. */
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
}

export const NEUTRAL_FILTER: FilterSettings = {
  preset: 'none',
  brightness: 0,
  contrast: 0,
  saturation: 0,
  temperature: 0,
};

interface Params {
  brightness: number;
  contrast: number;
  saturation: number;
  temperature: number;
  fade: number;
  sepia: number;
  vignette: number;
}

const ZERO: Params = { brightness: 0, contrast: 0, saturation: 0, temperature: 0, fade: 0, sepia: 0, vignette: 0 };

export const FILTER_PRESETS: { id: FilterPresetId; label: string; params: Partial<Params> }[] = [
  { id: 'none', label: 'Original', params: {} },
  { id: 'vivid', label: 'Vívido', params: { saturation: 0.45, contrast: 0.15 } },
  { id: 'warm', label: 'Cálido', params: { temperature: 0.6, saturation: 0.1 } },
  { id: 'cool', label: 'Frío', params: { temperature: -0.6, contrast: 0.05 } },
  { id: 'bw', label: 'B/N', params: { saturation: -1, contrast: 0.2 } },
  { id: 'vintage', label: 'Vintage', params: { sepia: 0.55, fade: 0.5, contrast: -0.1, vignette: 0.5 } },
  { id: 'fade', label: 'Suave', params: { fade: 0.8, saturation: -0.25, contrast: -0.15 } },
  { id: 'drama', label: 'Drama', params: { contrast: 0.45, saturation: -0.3, vignette: 0.8, brightness: -0.05 } },
];

export function isNeutralFilter(f: FilterSettings | undefined | null): boolean {
  return (
    !f ||
    (f.preset === 'none' && f.brightness === 0 && f.contrast === 0 && f.saturation === 0 && f.temperature === 0)
  );
}

function paramsOf(f: FilterSettings): Params {
  const preset = FILTER_PRESETS.find((p) => p.id === f.preset)?.params ?? {};
  const base = { ...ZERO, ...preset };
  return {
    ...base,
    brightness: base.brightness + f.brightness,
    contrast: base.contrast + f.contrast,
    saturation: Math.max(-1, base.saturation + f.saturation),
    temperature: base.temperature + f.temperature,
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
precision mediump float;
uniform sampler2D u_tex;
uniform vec4 u_rect;
uniform float u_bright, u_contrast, u_sat, u_temp, u_fade, u_sepia, u_vignette;
varying vec2 v_uv;
void main() {
  vec3 col = texture2D(u_tex, u_rect.xy + v_uv * u_rect.zw).rgb;
  col += u_bright * 0.35;
  col = (col - 0.5) * (1.0 + u_contrast) + 0.5;
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, 1.0 + u_sat);
  col += vec3(u_temp * 0.09, u_temp * 0.02, -u_temp * 0.09);
  vec3 sep = vec3(dot(col, vec3(0.393, 0.769, 0.189)), dot(col, vec3(0.349, 0.686, 0.168)), dot(col, vec3(0.272, 0.534, 0.131)));
  col = mix(col, sep, u_sepia);
  col = col * (1.0 - u_fade * 0.25) + u_fade * 0.1;
  float d = distance(v_uv, vec2(0.5));
  col *= 1.0 - u_vignette * smoothstep(0.3, 0.8, d);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

/** Aplica un filtro a una zona de un lienzo 2D, en el mismo lienzo. */
export class FilterPass {
  private canvas: HTMLCanvasElement | null = null;
  private gl: WebGLRenderingContext | null = null;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private texture: WebGLTexture | null = null;
  private broken = false;

  /**
   * Filtra el rectángulo (x, y, w, h) de `ctx`. Devuelve false si no se pudo (sin WebGL):
   * en ese caso el cuadro queda sin filtro.
   */
  apply(
    ctx: CanvasRenderingContext2D,
    filter: FilterSettings,
    x: number,
    y: number,
    w: number,
    h: number,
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
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, ctx.canvas);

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
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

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
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

    for (const name of ['tex', 'rect', 'bright', 'contrast', 'sat', 'temp', 'fade', 'sepia', 'vignette']) {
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
