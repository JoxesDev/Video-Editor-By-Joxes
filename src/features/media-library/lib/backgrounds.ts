// SPDX-License-Identifier: GPL-3.0-or-later
// Fondos ya hechos (colores, degradados y diseños). No se descargan: se dibujan con código, así
// que no pesan en la app. Al elegir uno se dibuja al tamaño del
// lienzo del proyecto en 1080p y se agrega como una imagen más.

import { DEFAULT_ASPECT, canvasSize, type AspectId } from '@/features/project';

type Ctx = CanvasRenderingContext2D;

export type BackgroundCategory = 'colors' | 'gradients' | 'designs';

export const BACKGROUND_CATEGORIES: { id: BackgroundCategory; label: string }[] = [
  { id: 'colors', label: 'Colores' },
  { id: 'gradients', label: 'Degradados' },
  { id: 'designs', label: 'Diseños' },
];

export interface Background {
  id: string;
  label: string;
  category: BackgroundCategory;
  /** Dibuja el fondo en un lienzo de w×h (todo proporcional al alto, para que la miniatura se vea igual). */
  draw: (ctx: Ctx, w: number, h: number) => void;
}

/** Números "al azar" que siempre salen iguales (la miniatura y el fondo grande coinciden). */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fill = (ctx: Ctx, w: number, h: number, style: string | CanvasGradient) => {
  ctx.fillStyle = style;
  ctx.fillRect(0, 0, w, h);
};

/** Degradado lineal con ángulo en grados (0 = de izquierda a derecha, 90 = de arriba a abajo). */
function linear(ctx: Ctx, w: number, h: number, angle: number, stops: string[]) {
  const r = (angle * Math.PI) / 180;
  const len = (Math.abs(w * Math.cos(r)) + Math.abs(h * Math.sin(r))) / 2;
  const dx = Math.cos(r) * len;
  const dy = Math.sin(r) * len;
  const g = ctx.createLinearGradient(w / 2 - dx, h / 2 - dy, w / 2 + dx, h / 2 + dy);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  fill(ctx, w, h, g);
}

function radial(ctx: Ctx, x: number, y: number, r: number, stops: string[]) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  return g;
}

/** Mancha de color difuminada (para mallas y auroras). */
function blob(ctx: Ctx, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = radial(ctx, x, y, r, [color, color.replace(/[\d.]+\)$/, '0)')]);
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Viñeta suave en los bordes. */
function vignette(ctx: Ctx, w: number, h: number, strength = 0.45) {
  const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, Math.hypot(w, h) / 2);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${strength})`);
  fill(ctx, w, h, g);
}

/** Grano fino (papel, película): puntos claros y oscuros al azar. */
function grain(ctx: Ctx, w: number, h: number, amount: number, seed: number) {
  const rand = rng(seed);
  const n = Math.round((w * h) / 90);
  const s = Math.max(1, h / 540);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${amount * rand()})` : `rgba(0,0,0,${amount * rand()})`;
    ctx.fillRect(rand() * w, rand() * h, s, s);
  }
}

const solid = (id: string, label: string, color: string): Background => ({
  id,
  label,
  category: 'colors',
  draw: (ctx, w, h) => fill(ctx, w, h, color),
});

const gradient = (id: string, label: string, angle: number, stops: string[]): Background => ({
  id,
  label,
  category: 'gradients',
  draw: (ctx, w, h) => linear(ctx, w, h, angle, stops),
});

export const BACKGROUNDS: Background[] = [
  // ── Colores ─────────────────────────────────────────────────────────────
  solid('negro', 'Negro', '#000000'),
  solid('blanco', 'Blanco', '#ffffff'),
  solid('carbon', 'Carbón', '#1f2328'),
  solid('crema', 'Crema', '#f5ecd7'),
  solid('rojo', 'Rojo', '#e11d48'),
  solid('naranja', 'Naranja', '#f97316'),
  solid('amarillo', 'Amarillo', '#facc15'),
  solid('verde', 'Verde', '#22c55e'),
  solid('turquesa', 'Turquesa', '#14b8a6'),
  solid('azul', 'Azul', '#2563eb'),
  solid('violeta', 'Violeta', '#7c3aed'),
  solid('rosa', 'Rosa', '#ec4899'),
  solid('pastel-rosa', 'Rosa pastel', '#fbcfe8'),
  solid('pastel-celeste', 'Celeste pastel', '#bae6fd'),
  solid('pastel-menta', 'Menta pastel', '#bbf7d0'),
  solid('chroma', 'Pantalla verde', '#00b140'),

  // ── Degradados ──────────────────────────────────────────────────────────
  gradient('atardecer', 'Atardecer', 90, ['#ff9a3c', '#ff5e7e', '#7b2ff7']),
  gradient('oceano', 'Océano', 135, ['#00c6ff', '#0072ff', '#1e1b6e']),
  gradient('menta', 'Menta', 45, ['#a8ff78', '#78ffd6']),
  gradient('durazno', 'Durazno', 120, ['#ffecd2', '#fcb69f']),
  gradient('noche', 'Noche', 90, ['#1e3a8a', '#0f172a', '#020617']),
  gradient('fuego', 'Fuego', 60, ['#f83600', '#f9d423']),
  gradient('lavanda', 'Lavanda', 135, ['#e0c3fc', '#8ec5fc']),
  gradient('bosque', 'Bosque', 90, ['#134e5e', '#71b280']),
  gradient('caramelo', 'Caramelo', 30, ['#f6d365', '#fda085']),
  gradient('uva', 'Uva', 135, ['#8e2de2', '#4a00e0']),
  gradient('arcoiris', 'Arcoíris', 0, ['#ff6b6b', '#feca57', '#48dbfb', '#5f27cd', '#ff9ff3']),
  {
    id: 'foco',
    label: 'Foco',
    category: 'gradients',
    draw: (ctx, w, h) => {
      fill(ctx, w, h, '#05070d');
      ctx.fillStyle = radial(ctx, w / 2, h * 0.45, h * 0.9, ['#3b82f6', '#1e3a8a', '#05070d']);
      ctx.fillRect(0, 0, w, h);
    },
  },
  {
    id: 'aurora',
    label: 'Aurora',
    category: 'gradients',
    draw: (ctx, w, h) => {
      fill(ctx, w, h, '#050b1f');
      blob(ctx, w * 0.2, h * 0.3, h * 0.8, 'rgba(34,211,238,0.75)');
      blob(ctx, w * 0.6, h * 0.2, h * 0.7, 'rgba(34,197,94,0.6)');
      blob(ctx, w * 0.85, h * 0.7, h * 0.8, 'rgba(168,85,247,0.7)');
      blob(ctx, w * 0.4, h * 0.9, h * 0.6, 'rgba(59,130,246,0.6)');
    },
  },
  {
    id: 'malla',
    label: 'Malla',
    category: 'gradients',
    draw: (ctx, w, h) => {
      fill(ctx, w, h, '#ffd1dc');
      blob(ctx, w * 0.1, h * 0.1, h * 0.9, 'rgba(255,154,158,0.95)');
      blob(ctx, w * 0.9, h * 0.15, h * 0.9, 'rgba(161,196,253,0.95)');
      blob(ctx, w * 0.75, h * 0.95, h * 0.9, 'rgba(194,233,251,0.95)');
      blob(ctx, w * 0.2, h * 0.95, h * 0.8, 'rgba(254,225,64,0.8)');
    },
  },

  // ── Diseños ─────────────────────────────────────────────────────────────
  {
    id: 'lunares',
    label: 'Lunares',
    category: 'designs',
    draw: (ctx, w, h) => {
      fill(ctx, w, h, '#f43f5e');
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      const step = h / 8;
      const r = step * 0.18;
      for (let row = 0, y = step / 2; y < h + step; row++, y += step / 2) {
        for (let x = (row % 2) * (step / 2); x < w + step; x += step) {
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    },
  },
  {
    id: 'rayas',
    label: 'Rayas',
    category: 'designs',
    draw: (ctx, w, h) => {
      fill(ctx, w, h, '#fde68a');
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-Math.PI / 4);
      ctx.fillStyle = '#f59e0b';
      const band = h / 12;
      const size = Math.hypot(w, h);
      for (let x = -size; x < size; x += band * 2) ctx.fillRect(x, -size, band, size * 2);
      ctx.restore();
    },
  },
  {
    id: 'cuadricula',
    label: 'Cuadrícula',
    category: 'designs',
    draw: (ctx, w, h) => {
      fill(ctx, w, h, '#f8fafc');
      const step = h / 18;
      ctx.lineWidth = Math.max(1, h / 1080);
      for (let i = 0, x = 0; x <= w; i++, x += step) {
        ctx.strokeStyle = i % 4 === 0 ? 'rgba(59,130,246,0.45)' : 'rgba(59,130,246,0.18)';
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let i = 0, y = 0; y <= h; i++, y += step) {
        ctx.strokeStyle = i % 4 === 0 ? 'rgba(59,130,246,0.45)' : 'rgba(59,130,246,0.18)';
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    },
  },
  {
    id: 'cuadros',
    label: 'Cuadros',
    category: 'designs',
    draw: (ctx, w, h) => {
      fill(ctx, w, h, '#111827');
      ctx.fillStyle = '#f9fafb';
      const step = h / 9;
      for (let r = 0; r * step < h; r++) for (let c = r % 2; c * step < w; c += 2) ctx.fillRect(c * step, r * step, step, step);
    },
  },
  {
    id: 'bokeh',
    label: 'Bokeh',
    category: 'designs',
    draw: (ctx, w, h) => {
      linear(ctx, w, h, 90, ['#1a0b2e', '#3b0f4f', '#120720']);
      const rand = rng(7);
      const colors = ['255,183,77', '255,105,180', '138,180,248', '255,236,179'];
      for (let i = 0; i < 46; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = h * (0.03 + rand() * 0.11);
        const c = colors[Math.floor(rand() * colors.length)];
        ctx.fillStyle = radial(ctx, x, y, r, [`rgba(${c},${0.35 + rand() * 0.35})`, `rgba(${c},0.25)`, `rgba(${c},0)`]);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  },
  {
    id: 'confeti',
    label: 'Confeti',
    category: 'designs',
    draw: (ctx, w, h) => {
      fill(ctx, w, h, '#fffbeb');
      const rand = rng(21);
      const colors = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899'];
      const u = h / 1080;
      for (let i = 0; i < 220; i++) {
        ctx.save();
        ctx.translate(rand() * w, rand() * h);
        ctx.rotate(rand() * Math.PI);
        ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
        if (rand() < 0.5) ctx.fillRect(-14 * u, -5 * u, 28 * u, 10 * u);
        else {
          ctx.beginPath();
          ctx.arc(0, 0, 8 * u, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    },
  },
  {
    id: 'rayos',
    label: 'Rayos',
    category: 'designs',
    draw: (ctx, w, h) => {
      fill(ctx, w, h, '#fb923c');
      ctx.fillStyle = '#fdba74';
      const cx = w / 2;
      const cy = h / 2;
      const R = Math.hypot(w, h);
      const n = 24;
      for (let i = 0; i < n; i += 2) {
        const a0 = (i / n) * Math.PI * 2;
        const a1 = ((i + 1) / n) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(a0) * R, cy + Math.sin(a0) * R);
        ctx.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R);
        ctx.fill();
      }
      ctx.fillStyle = radial(ctx, cx, cy, h * 0.6, ['rgba(255,247,237,0.9)', 'rgba(255,247,237,0)']);
      ctx.fillRect(0, 0, w, h);
    },
  },
  {
    id: 'ondas',
    label: 'Ondas',
    category: 'designs',
    draw: (ctx, w, h) => {
      fill(ctx, w, h, '#0c4a6e');
      const colors = ['#075985', '#0369a1', '#0284c7', '#0ea5e9', '#38bdf8', '#7dd3fc'];
      colors.forEach((c, i) => {
        const base = h * (0.3 + i * 0.13);
        const amp = h * 0.05;
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += w / 60) ctx.lineTo(x, base + Math.sin((x / w) * Math.PI * 3 + i * 1.3) * amp);
        ctx.lineTo(w, h);
        ctx.fill();
      });
    },
  },
  {
    id: 'retro',
    label: 'Retro',
    category: 'designs',
    draw: (ctx, w, h) => {
      const horizon = h * 0.62;
      linear(ctx, w, h, 90, ['#1a0033', '#4a0e6b', '#ff2e88']);
      // Sol con franjas
      const r = h * 0.28;
      const cx = w / 2;
      const cy = horizon - r * 0.25;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();
      const g = ctx.createLinearGradient(0, cy - r, 0, cy + r);
      g.addColorStop(0, '#ffe56b');
      g.addColorStop(1, '#ff3d8b');
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = '#4a0e6b';
      for (let i = 0; i < 6; i++) {
        const y = cy - r * 0.15 + i * r * 0.1;
        ctx.fillRect(cx - r, y, r * 2, r * (0.015 + i * 0.012));
      }
      ctx.restore();
      // Suelo con cuadrícula en perspectiva
      ctx.fillStyle = '#12001f';
      ctx.fillRect(0, horizon, w, h - horizon);
      ctx.strokeStyle = '#ff2ef0';
      ctx.lineWidth = Math.max(1, h / 400);
      for (let i = -14; i <= 14; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * (w / 60), horizon);
        ctx.lineTo(cx + i * (w / 7), h);
        ctx.stroke();
      }
      for (let i = 1; i < 10; i++) {
        const y = horizon + (h - horizon) * Math.pow(i / 9, 2);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    },
  },
  {
    id: 'estrellas',
    label: 'Estrellas',
    category: 'designs',
    draw: (ctx, w, h) => {
      linear(ctx, w, h, 90, ['#020617', '#0b1440', '#1e1b4b']);
      blob(ctx, w * 0.7, h * 0.4, h * 0.6, 'rgba(99,102,241,0.25)');
      const rand = rng(3);
      for (let i = 0; i < 420; i++) {
        const r = (h / 1080) * (rand() < 0.92 ? 0.8 + rand() * 1.4 : 2.5 + rand() * 2);
        ctx.fillStyle = `rgba(255,255,255,${0.35 + rand() * 0.65})`;
        ctx.beginPath();
        ctx.arc(rand() * w, rand() * h, r, 0, Math.PI * 2);
        ctx.fill();
      }
    },
  },
  {
    id: 'geometrico',
    label: 'Geométrico',
    category: 'designs',
    draw: (ctx, w, h) => {
      const rand = rng(11);
      const palette = ['#0f766e', '#115e59', '#134e4a', '#14b8a6', '#0d9488', '#2dd4bf'];
      const s = h / 5;
      const tri = (s * Math.sqrt(3)) / 2;
      for (let row = -1; row * tri < h + tri; row++) {
        for (let col = -1; col * (s / 2) < w + s; col++) {
          const x = col * (s / 2);
          const y = row * tri;
          const up = (row + col) % 2 === 0;
          ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
          ctx.beginPath();
          if (up) {
            ctx.moveTo(x, y + tri);
            ctx.lineTo(x + s / 2, y);
            ctx.lineTo(x + s, y + tri);
          } else {
            ctx.moveTo(x, y);
            ctx.lineTo(x + s, y);
            ctx.lineTo(x + s / 2, y + tri);
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = ctx.fillStyle;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    },
  },
  {
    id: 'memphis',
    label: 'Memphis',
    category: 'designs',
    draw: (ctx, w, h) => {
      fill(ctx, w, h, '#fef3c7');
      const rand = rng(5);
      const colors = ['#f43f5e', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#111827'];
      const u = h / 1080;
      ctx.lineCap = 'round';
      for (let i = 0; i < 48; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const c = colors[Math.floor(rand() * colors.length)];
        const kind = Math.floor(rand() * 4);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rand() * Math.PI * 2);
        ctx.fillStyle = c;
        ctx.strokeStyle = c;
        ctx.lineWidth = 10 * u;
        if (kind === 0) {
          ctx.beginPath();
          ctx.moveTo(0, -36 * u);
          ctx.lineTo(32 * u, 22 * u);
          ctx.lineTo(-32 * u, 22 * u);
          ctx.closePath();
          ctx.fill();
        } else if (kind === 1) {
          ctx.beginPath();
          ctx.arc(0, 0, 26 * u, 0, Math.PI * 2);
          ctx.stroke();
        } else if (kind === 2) {
          ctx.beginPath();
          for (let k = 0; k <= 4; k++) ctx.lineTo(-60 * u + k * 30 * u, k % 2 ? -14 * u : 14 * u);
          ctx.stroke();
        } else {
          ctx.fillRect(-8 * u, -40 * u, 16 * u, 80 * u);
          ctx.fillRect(-40 * u, -8 * u, 80 * u, 16 * u);
        }
        ctx.restore();
      }
    },
  },
  {
    id: 'papel',
    label: 'Papel',
    category: 'designs',
    draw: (ctx, w, h) => {
      linear(ctx, w, h, 60, ['#efe2c6', '#e5d3ad', '#efe2c6']);
      grain(ctx, w, h, 0.18, 9);
      vignette(ctx, w, h, 0.28);
    },
  },
  {
    id: 'pizarra',
    label: 'Pizarra',
    category: 'designs',
    draw: (ctx, w, h) => {
      fill(ctx, w, h, '#1f3b2d');
      blob(ctx, w * 0.3, h * 0.4, h * 0.9, 'rgba(255,255,255,0.06)');
      blob(ctx, w * 0.75, h * 0.6, h * 0.8, 'rgba(255,255,255,0.05)');
      grain(ctx, w, h, 0.14, 13);
      vignette(ctx, w, h, 0.5);
    },
  },
  {
    id: 'neon',
    label: 'Neón',
    category: 'designs',
    draw: (ctx, w, h) => {
      fill(ctx, w, h, '#07010f');
      const u = h / 1080;
      const lines: [string, number][] = [
        ['#22d3ee', 0.3],
        ['#e879f9', 0.5],
        ['#a3e635', 0.7],
      ];
      for (const [c, k] of lines) {
        ctx.save();
        ctx.shadowColor = c;
        ctx.shadowBlur = 40 * u;
        ctx.strokeStyle = c;
        ctx.lineWidth = 8 * u;
        ctx.beginPath();
        for (let x = 0; x <= w; x += w / 80) ctx.lineTo(x, h * k + Math.sin((x / w) * Math.PI * 2 + k * 6) * h * 0.08);
        ctx.stroke();
        ctx.restore();
      }
      vignette(ctx, w, h, 0.6);
    },
  },
];

export const backgroundById = (id: string) => BACKGROUNDS.find((b) => b.id === id);

/** Miniaturas ya dibujadas (son pocas y chicas). */
const thumbs = new Map<string, string>();

export function backgroundThumbnail(bg: Background): string {
  const cached = thumbs.get(bg.id);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 108;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  bg.draw(ctx, canvas.width, canvas.height);
  const url = canvas.toDataURL('image/jpeg', 0.8);
  canvas.width = canvas.height = 0;
  thumbs.set(bg.id, url);
  return url;
}

/** Nombre del archivo del fondo (sirve también para reconocer si ya está en el proyecto). */
export const backgroundFileName = (bg: Background, aspect: AspectId) =>
  // En 16:9 sin sufijo: así se reconocen los fondos de los proyectos de antes.
  `Fondo ${bg.label}${aspect === DEFAULT_ASPECT ? '' : ` ${aspect.replace(':', 'x')}`}.${bg.category === 'colors' ? 'png' : 'jpg'}`;

/** ¿Este archivo es uno de los fondos ya hechos? (en cualquier formato) */
export const isBackgroundFile = (name: string) => {
  const label = /^Fondo (.+?)(?: \d+x\d+)?\.(?:png|jpg)$/.exec(name)?.[1];
  return !!label && BACKGROUNDS.some((b) => b.label === label);
};

/** Dibuja el fondo con el formato del proyecto (en 1080p) y lo devuelve como archivo de imagen. */
export async function renderBackgroundFile(bg: Background, aspect: AspectId): Promise<File> {
  const canvas = document.createElement('canvas');
  Object.assign(canvas, canvasSize(aspect, 1080));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo dibujar el fondo.');
  bg.draw(ctx, canvas.width, canvas.height);
  // Los colores lisos en PNG pesan casi nada; los degradados y diseños en JPEG.
  const type = bg.category === 'colors' ? 'image/png' : 'image/jpeg';
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.92));
  // Se libera enseguida: en el iPhone un lienzo de 1920×1080 ocupa ~8 MB.
  canvas.width = canvas.height = 0;
  if (!blob) throw new Error('No se pudo dibujar el fondo.');
  return new File([blob], backgroundFileName(bg, aspect), { type });
}
