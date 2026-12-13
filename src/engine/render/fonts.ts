// SPDX-License-Identifier: GPL-3.0-or-later
// Catálogo de tipografías para los textos.
//
// Las fuentes libres vienen de Google Fonts a través de Fontsource (paquetes npm @fontsource/*,
// licencias SIL OFL 1.1 o Apache 2.0, compatibles con GPL). Se sirven desde la propia app
// (mismo origen: no chocan con COEP require-corp, no dependen de terceros y funcionan sin
// conexión una vez descargadas) y solo se descargan cuando se usan: el build copia los .woff2
// como archivos aparte, no van dentro del JavaScript.

/** Archivos .woff2 (subconjunto latino: incluye ñ y tildes), como URL. */
const FILES = import.meta.glob('/node_modules/@fontsource/*/files/*-latin-{400,700}-normal.woff2', {
  query: '?url',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export type FontCategory = 'system' | 'modern' | 'impact' | 'elegant' | 'script' | 'fun' | 'retro';

export const FONT_CATEGORIES: { id: FontCategory; label: string }[] = [
  { id: 'modern', label: 'Modernas' },
  { id: 'impact', label: 'Títulos' },
  { id: 'elegant', label: 'Elegantes' },
  { id: 'script', label: 'A mano' },
  { id: 'fun', label: 'Divertidas' },
  { id: 'retro', label: 'Retro' },
  { id: 'system', label: 'Del sistema' },
];

export interface FontDef {
  label: string;
  category: FontCategory;
  /** Familia CSS completa (con respaldos). */
  css: string;
  /** Paquete de Fontsource (sin @fontsource/) si es una fuente descargable. */
  pkg?: string;
  /** Tiene archivo en negrita (700); si no, el navegador la engrosa. */
  bold?: boolean;
}

const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';
const CURSIVE = '"Marker Felt", "Comic Sans MS", cursive';

/** Fuente descargable: la familia lleva el prefijo JX para no mezclarse con las instaladas. */
const web = (label: string, pkg: string, category: FontCategory, fallback: string, bold = false): FontDef => ({
  label,
  category,
  css: `"JX ${label}", ${fallback}`,
  pkg,
  bold,
});

export const FONTS = {
  // Del sistema (los identificadores son los de la primera versión: no cambiarlos)
  sans: { label: 'Moderna', category: 'system', css: SANS },
  serif: { label: 'Clásica', category: 'system', css: SERIF },
  impact: { label: 'Impacto', category: 'system', css: 'Impact, "Arial Black", "Helvetica Neue", sans-serif' },
  mono: { label: 'Máquina', category: 'system', css: '"Courier New", ui-monospace, monospace' },
  hand: { label: 'A mano', category: 'system', css: '"Marker Felt", "Comic Sans MS", "Bradley Hand", cursive' },
  // Modernas
  montserrat: web('Montserrat', 'montserrat', 'modern', SANS, true),
  poppins: web('Poppins', 'poppins', 'modern', SANS, true),
  roboto: web('Roboto', 'roboto', 'modern', SANS, true),
  fredoka: web('Fredoka', 'fredoka', 'modern', SANS, true),
  righteous: web('Righteous', 'righteous', 'modern', SANS),
  // Impacto
  oswald: web('Oswald', 'oswald', 'impact', SANS, true),
  bebas: web('Bebas Neue', 'bebas-neue', 'impact', SANS),
  anton: web('Anton', 'anton', 'impact', SANS),
  archivoBlack: web('Archivo Black', 'archivo-black', 'impact', SANS),
  bungee: web('Bungee', 'bungee', 'impact', SANS),
  // Elegantes
  playfair: web('Playfair Display', 'playfair-display', 'elegant', SERIF, true),
  merriweather: web('Merriweather', 'merriweather', 'elegant', SERIF, true),
  abril: web('Abril Fatface', 'abril-fatface', 'elegant', SERIF),
  specialElite: web('Special Elite', 'special-elite', 'elegant', 'monospace'),
  // A mano
  dancing: web('Dancing Script', 'dancing-script', 'script', CURSIVE, true),
  greatVibes: web('Great Vibes', 'great-vibes', 'script', CURSIVE),
  pacifico: web('Pacifico', 'pacifico', 'script', CURSIVE),
  caveat: web('Caveat', 'caveat', 'script', CURSIVE, true),
  marker: web('Permanent Marker', 'permanent-marker', 'script', CURSIVE),
  shadows: web('Shadows Into Light', 'shadows-into-light', 'script', CURSIVE),
  // Divertidas
  lobster: web('Lobster', 'lobster', 'fun', CURSIVE),
  bangers: web('Bangers', 'bangers', 'fun', SANS),
  lilita: web('Lilita One', 'lilita-one', 'fun', SANS),
  luckiest: web('Luckiest Guy', 'luckiest-guy', 'fun', SANS),
  creepster: web('Creepster', 'creepster', 'fun', CURSIVE),
  // Más modernas
  inter: web('Inter', 'inter', 'modern', SANS, true),
  lato: web('Lato', 'lato', 'modern', SANS, true),
  openSans: web('Open Sans', 'open-sans', 'modern', SANS, true),
  raleway: web('Raleway', 'raleway', 'modern', SANS, true),
  nunito: web('Nunito', 'nunito', 'modern', SANS, true),
  quicksand: web('Quicksand', 'quicksand', 'modern', SANS, true),
  rubik: web('Rubik', 'rubik', 'modern', SANS, true),
  workSans: web('Work Sans', 'work-sans', 'modern', SANS, true),
  josefin: web('Josefin Sans', 'josefin-sans', 'modern', SANS, true),
  comfortaa: web('Comfortaa', 'comfortaa', 'modern', SANS, true),
  leagueSpartan: web('League Spartan', 'league-spartan', 'modern', SANS, true),
  baloo: web('Baloo 2', 'baloo-2', 'modern', SANS, true),
  // Más títulos
  teko: web('Teko', 'teko', 'impact', SANS, true),
  staatliches: web('Staatliches', 'staatliches', 'impact', SANS),
  fjalla: web('Fjalla One', 'fjalla-one', 'impact', SANS),
  barlowCondensed: web('Barlow Condensed', 'barlow-condensed', 'impact', SANS, true),
  archivoNarrow: web('Archivo Narrow', 'archivo-narrow', 'impact', SANS, true),
  passion: web('Passion One', 'passion-one', 'impact', SANS, true),
  russo: web('Russo One', 'russo-one', 'impact', SANS),
  alfaSlab: web('Alfa Slab One', 'alfa-slab-one', 'impact', SERIF),
  delaGothic: web('Dela Gothic One', 'dela-gothic-one', 'impact', SANS),
  blackOps: web('Black Ops One', 'black-ops-one', 'impact', SANS),
  // Más elegantes
  lora: web('Lora', 'lora', 'elegant', SERIF, true),
  cinzel: web('Cinzel', 'cinzel', 'elegant', SERIF, true),
  cormorant: web('Cormorant Garamond', 'cormorant-garamond', 'elegant', SERIF, true),
  baskerville: web('Libre Baskerville', 'libre-baskerville', 'elegant', SERIF, true),
  dmSerif: web('DM Serif Display', 'dm-serif-display', 'elegant', SERIF),
  // Más a mano
  satisfy: web('Satisfy', 'satisfy', 'script', CURSIVE),
  sacramento: web('Sacramento', 'sacramento', 'script', CURSIVE),
  kaushan: web('Kaushan Script', 'kaushan-script', 'script', CURSIVE),
  yellowtail: web('Yellowtail', 'yellowtail', 'script', CURSIVE),
  allura: web('Allura', 'allura', 'script', CURSIVE),
  indieFlower: web('Indie Flower', 'indie-flower', 'script', CURSIVE),
  amatic: web('Amatic SC', 'amatic-sc', 'script', CURSIVE, true),
  gloria: web('Gloria Hallelujah', 'gloria-hallelujah', 'script', CURSIVE),
  patrickHand: web('Patrick Hand', 'patrick-hand', 'script', CURSIVE),
  rockSalt: web('Rock Salt', 'rock-salt', 'script', CURSIVE),
  // Más divertidas
  titan: web('Titan One', 'titan-one', 'fun', SANS),
  chewy: web('Chewy', 'chewy', 'fun', SANS),
  cherryBomb: web('Cherry Bomb One', 'cherry-bomb-one', 'fun', SANS),
  bungeeShade: web('Bungee Shade', 'bungee-shade', 'fun', SANS),
  nosifer: web('Nosifer', 'nosifer', 'fun', SANS),
  metalMania: web('Metal Mania', 'metal-mania', 'fun', SERIF),
  pirata: web('Pirata One', 'pirata-one', 'fun', SERIF),
  rye: web('Rye', 'rye', 'fun', SERIF),
  // Retro
  pixel: web('Press Start 2P', 'press-start-2p', 'retro', 'monospace'),
  vt323: web('VT323', 'vt323', 'retro', 'monospace'),
  silkscreen: web('Silkscreen', 'silkscreen', 'retro', 'monospace', true),
  spaceMono: web('Space Mono', 'space-mono', 'retro', 'monospace', true),
  orbitron: web('Orbitron', 'orbitron', 'retro', SANS, true),
  audiowide: web('Audiowide', 'audiowide', 'retro', SANS),
  exo2: web('Exo 2', 'exo-2', 'retro', SANS, true),
  monoton: web('Monoton', 'monoton', 'retro', SANS),
  rubikMono: web('Rubik Mono One', 'rubik-mono-one', 'retro', SANS),
} satisfies Record<string, FontDef>;

export type FontId = keyof typeof FONTS;

const fontDef = (id: string): FontDef => (FONTS as Record<string, FontDef>)[id] ?? FONTS.sans;

export const fontCss = (id: string): string => fontDef(id).css;

const fileUrl = (pkg: string, weight: 400 | 700): string | undefined =>
  FILES[`/node_modules/@fontsource/${pkg}/files/${pkg}-latin-${weight}-normal.woff2`];

const ready = new Set<string>();
const loading = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();

/** La fuente ya se puede dibujar (las del sistema siempre). */
export function isFontReady(id: string): boolean {
  const def = fontDef(id);
  return !def.pkg || ready.has(id);
}

/**
 * Descarga y registra una fuente (una sola vez). Si falla, se sigue usando la de respaldo:
 * el texto nunca deja de dibujarse.
 */
export function loadFont(id: string): Promise<void> {
  const def = fontDef(id);
  if (!def.pkg || ready.has(id)) return Promise.resolve();
  let p = loading.get(id);
  if (p) return p;
  const pkg = def.pkg;
  const family = `JX ${def.label}`;
  const weights: (400 | 700)[] = def.bold ? [400, 700] : [400];
  p = Promise.all(
    weights.map(async (w) => {
      const url = fileUrl(pkg, w);
      if (!url) return;
      const face = new FontFace(family, `url(${url}) format("woff2")`, { weight: String(w), display: 'swap' });
      await face.load();
      document.fonts.add(face);
    }),
  )
    .then(() => {
      ready.add(id);
      for (const cb of listeners) cb();
    })
    .catch((err) => {
      console.warn(`No se pudo cargar la fuente ${def.label}`, err);
      loading.delete(id); // se puede volver a intentar
    });
  loading.set(id, p);
  return p;
}

/** Carga todas las fuentes indicadas (antes de exportar, para que salgan bien desde el primer cuadro). */
export function loadFonts(ids: Iterable<string>): Promise<void> {
  return Promise.all([...new Set(ids)].map(loadFont)).then(() => undefined);
}

/** Avisa cada vez que termina de cargar una fuente (para volver a dibujar). */
export function onFontLoaded(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Peso real a usar: 700 en negrita, 400 normal (las del sistema, 500 como antes). */
export const fontWeight = (id: string, bold: boolean): number => (bold ? 700 : fontDef(id).pkg ? 400 : 500);
