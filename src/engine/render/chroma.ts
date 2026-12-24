// SPDX-License-Identifier: GPL-3.0-or-later
// Chroma key de las capas: volver transparente un color (pantalla verde, azul o cualquier otro).
// El recorte lo hace el mismo programa WebGL de los filtros (ver filters.ts): una sola pasada.

export interface ChromaKey {
  enabled: boolean;
  /** Color que se quita (#rrggbb). */
  color: string;
  /** Cuánto se puede alejar un color del elegido y aun así quitarse, 0–1. */
  tolerance: number;
  /** Qué tan gradual es el borde del recorte, 0–1. */
  softness: number;
  /** Cuánto se quita del reflejo del color sobre lo que queda, 0–1. */
  spill: number;
}

export const DEFAULT_CHROMA: ChromaKey = { enabled: true, color: '#00b140', tolerance: 0.5, softness: 0.2, spill: 0.6 };

export const hasChroma = (key: ChromaKey | null | undefined): key is ChromaKey => !!key?.enabled;

type Rgb = [number, number, number];

const parseHex = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1), 16) || 0;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

const toHex = (rgb: Rgb): string =>
  `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;

/** Brillo y color (YCbCr) por separado; el color va de -0.5 a 0.5. */
const toYcc = ([r, g, b]: Rgb): Rgb => [
  0.299 * r + 0.587 * g + 0.114 * b,
  -0.168736 * r - 0.331264 * g + 0.5 * b,
  0.5 * r - 0.418688 * g - 0.081312 * b,
];

const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Valores para el programa WebGL. */
export function chromaUniforms(key: ChromaKey) {
  const ycc = toYcc(parseHex(key.color));
  const strength = Math.hypot(ycc[1], ycc[2]);
  // Un color vivo se compara solo por su tono, así se quita aunque la luz sea despareja. Blanco,
  // negro y grises no tienen tono: ahí cuenta el brillo (si no, se borrarían todos los grises).
  const vivid = smoothstep(0.04, 0.12, strength);
  return {
    key: ycc,
    dir: (vivid > 0 ? [ycc[1] / strength, ycc[2] / strength] : [0, 0]) as [number, number],
    lumaWeight: 1 - vivid,
    scale: 0.4 + (strength - 0.4) * vivid, // con un color vivo, un gris queda a distancia 1
    from: Math.max(0.01, key.tolerance),
    to: Math.max(0.01, key.tolerance) + 0.02 + key.softness * 0.9,
    spill: key.spill * vivid,
  };
}

/** Color en un punto (0–1) de la imagen: promedio de 5×5 píxeles, para no elegir ruido. */
export function sampleColor(image: ImageData, u: number, v: number): string {
  const cx = Math.max(0, Math.min(image.width - 1, Math.floor(u * image.width)));
  const cy = Math.max(0, Math.min(image.height - 1, Math.floor(v * image.height)));
  const sum: Rgb = [0, 0, 0];
  let count = 0;
  for (let y = Math.max(0, cy - 2); y <= Math.min(image.height - 1, cy + 2); y++) {
    for (let x = Math.max(0, cx - 2); x <= Math.min(image.width - 1, cx + 2); x++) {
      const i = (y * image.width + x) * 4;
      for (let c = 0; c < 3; c++) sum[c] += image.data[i + c];
      count++;
    }
  }
  return toHex([sum[0] / count, sum[1] / count, sum[2] / count]);
}

/** Grupos para buscar el fondo: 36 de tono (vuelta completa) y 9 de brillo (blanco, negro, grises). */
const HUES = 36;
const GRAYS = 9;

/**
 * Color del fondo: el que más se repite en los bordes de arriba, izquierda y derecha (abajo suele
 * estar la persona). Los colores vivos se agrupan por tono, así una pantalla verde con luz
 * despareja cuenta como un solo color. Devuelve null si no hay uno claro.
 */
export function detectKeyColor(image: ImageData): string | null {
  const { width: w, height: h, data } = image;
  const groups = Array.from({ length: HUES + GRAYS }, () => ({ sum: [0, 0, 0] as Rgb, count: 0 }));
  const step = Math.max(1, Math.round(Math.max(w, h) / 160));
  const inset = Math.min(step, w - 1, h - 1); // la última línea a veces viene oscura
  let total = 0;
  const add = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    total++;
    if (data[i + 3] < 128) return;
    const [luma, cb, cr] = toYcc([data[i] / 255, data[i + 1] / 255, data[i + 2] / 255]);
    const hue = Math.floor(((Math.atan2(cr, cb) + Math.PI) / (2 * Math.PI)) * HUES) % HUES;
    const group = groups[Math.hypot(cb, cr) < 0.08 ? HUES + Math.round(luma * (GRAYS - 1)) : hue];
    for (let c = 0; c < 3; c++) group.sum[c] += data[i + c];
    group.count++;
  };
  for (let x = 0; x < w; x += step) add(x, inset);
  for (let y = 0; y < h; y += step) {
    add(inset, y);
    add(w - 1 - inset, y);
  }
  // Cada grupo se suma con sus vecinos: un color puede caer justo entre dos.
  const best = groups
    .map((_, i) => {
      const near =
        i < HUES
          ? [-2, -1, 0, 1, 2].map((d) => groups[(i + d + HUES) % HUES])
          : [-1, 0, 1].flatMap((d) => (i + d >= HUES ? (groups[i + d] ?? []) : []));
      const sum = near.reduce<Rgb>((s, g) => [s[0] + g.sum[0], s[1] + g.sum[1], s[2] + g.sum[2]], [0, 0, 0]);
      return { sum, count: near.reduce((n, g) => n + g.count, 0) };
    })
    .sort((a, b) => b.count - a.count)[0];
  if (best.count < total * 0.4) return null;
  return toHex([best.sum[0] / best.count, best.sum[1] / best.count, best.sum[2] / best.count]);
}
