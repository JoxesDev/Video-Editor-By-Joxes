// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Blend,
  Bold,
  ChevronLeft,
  ChevronRight,
  Droplet,
  Gauge,
  Maximize2,
  Palette,
  Pipette,
  SlidersHorizontal,
  Sparkles,
  Zap,
  Square,
  SquareDashed,
  Sun,
  Type,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import { ANIM_IN_OUT, ANIM_LOOP, BLEND_MODES, FILTER_PRESETS, FONTS, effectDef, isNeutralFilter } from '@/engine';
import { EffectPicker, FilterEditor, SpeedPicker } from '@/features/effects';
import { formatTime } from '@/shared/lib/time';
import { useProjectStore, type EffectOverlay, type Overlay, type TextOverlay } from '@/features/project';
import { Dot } from './controls';
import { ChromaSection } from './ChromaSection';
import { FontPicker } from './FontPicker';
import {
  AnimationSection,
  BackgroundSection,
  BlendSection,
  ColorSection,
  EffectIntensitySection,
  EffectSpeedSection,
  StyleSection,
  GlowSection,
  OpacitySection,
  ShadowSection,
  SizeSection,
  StrokeSection,
  VolumeSection,
} from './sections';

interface OverlayFormProps {
  overlayId: string;
  /** Enfocar el texto al abrir (al crear un texto nuevo). */
  autoFocus?: boolean;
}

export type OverlaySectionId =
  | 'filter'
  | 'chroma'
  | 'font'
  | 'style'
  | 'color'
  | 'size'
  | 'opacity'
  | 'blend'
  | 'stroke'
  | 'shadow'
  | 'glow'
  | 'bg'
  | 'anim'
  | 'volume'
  | 'effect'
  | 'intensity'
  | 'speed';

export interface Item {
  id: OverlaySectionId;
  label: string;
  icon: ReactNode;
  /** Valor actual, para verlo sin entrar. */
  summary: ReactNode;
  textOnly?: boolean;
  videoOnly?: boolean;
  /** Solo imágenes y videos. */
  mediaOnly?: boolean;
}

const pct = (v: number) => `${Math.round(v * 100)}%`;
const onOff = (on: boolean, color?: string) =>
  on ? (
    <>
      {color && <Dot color={color} />}Sí
    </>
  ) : (
    'No'
  );

function animSummary(o: Overlay): string {
  const parts = [
    o.anim?.in && ANIM_IN_OUT[o.anim.in.type],
    o.anim?.loop && ANIM_LOOP[o.anim.loop.type],
    o.anim?.out && ANIM_IN_OUT[o.anim.out.type],
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Ninguna';
}

function filterLabel(f: Overlay['filter']): string {
  if (!f || isNeutralFilter(f)) return 'Original';
  const preset = FILTER_PRESETS.find((p) => p.id === f.preset);
  return preset && preset.id !== 'none' ? preset.label : 'Ajustado';
}

const ALIGN = { left: 'Izquierda', center: 'Centro', right: 'Derecha' } as const;
function styleSummary(t: TextOverlay): string {
  return [t.bold && 'Negrita', t.italic && 'Cursiva', ALIGN[t.align]].filter(Boolean).join(' · ');
}

/** Funciones de una capa, en el orden de la lista. */
export function overlayItems(o: Overlay): Item[] {
  if (o.kind === 'effect') return effectItems(o);
  const t = o.kind === 'text' ? o : null;
  const v = o.kind === 'video' ? o : null;
  const list: Item[] = [
    {
      id: 'volume',
      label: 'Volumen',
      icon: v?.volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />,
      summary: v && pct(v.volume),
      videoOnly: true,
    },
    { id: 'speed', label: 'Velocidad', icon: <Gauge size={18} />, summary: v && `${v.speed ?? 1}x`, videoOnly: true },
    { id: 'font', label: 'Fuente', icon: <Type size={18} />, summary: t && FONTS[t.font]?.label, textOnly: true },
    { id: 'style', label: 'Estilo', icon: <Bold size={18} />, summary: t && styleSummary(t), textOnly: true },
    { id: 'color', label: 'Color', icon: <Palette size={18} />, summary: t && <Dot color={t.color} />, textOnly: true },
    {
      id: 'filter',
      label: 'Filtros',
      icon: <SlidersHorizontal size={18} />,
      summary: o.kind !== 'text' && filterLabel(o.filter),
      mediaOnly: true,
    },
    {
      id: 'chroma',
      label: 'Chroma key',
      icon: <Pipette size={18} />,
      summary: onOff(!!o.chroma?.enabled, o.chroma?.color),
      mediaOnly: true,
    },
    { id: 'size', label: 'Tamaño', icon: <Maximize2 size={18} />, summary: pct(o.scale) },
    { id: 'opacity', label: 'Opacidad', icon: <Droplet size={18} />, summary: pct(o.opacity) },
    { id: 'blend', label: 'Combinación', icon: <Blend size={18} />, summary: BLEND_MODES[o.blend ?? 'normal'] },
    { id: 'stroke', label: 'Borde', icon: <SquareDashed size={18} />, summary: t && onOff(t.stroke.enabled, t.stroke.color), textOnly: true },
    { id: 'shadow', label: 'Sombra', icon: <Sun size={18} />, summary: t && onOff(t.shadow.enabled, t.shadow.color), textOnly: true },
    { id: 'glow', label: 'Brillo', icon: <Sparkles size={18} />, summary: t && onOff(t.glow.enabled, t.glow.color), textOnly: true },
    { id: 'bg', label: 'Fondo', icon: <Square size={18} />, summary: t && onOff(t.bg.enabled, t.bg.color), textOnly: true },
    { id: 'anim', label: 'Animación', icon: <Wand2 size={18} />, summary: animSummary(o) },
  ];
  return list.filter((i) => (!i.textOnly || t) && (!i.videoOnly || v) && (!i.mediaOnly || !t));
}

/** Funciones de un efecto: cuál es, su intensidad y su velocidad (si se mueve). */
function effectItems(o: EffectOverlay): Item[] {
  const def = effectDef(o.effect);
  const list: Item[] = [{ id: 'effect', label: 'Efecto', icon: <Sparkles size={18} />, summary: def?.label ?? o.effect }];
  if (def?.knob) list.push({ id: 'intensity', label: def.knob, icon: <Zap size={18} />, summary: pct(o.intensity) });
  if (def?.animated) list.push({ id: 'speed', label: 'Velocidad', icon: <Gauge size={18} />, summary: `${+o.speed.toFixed(2)}×` });
  return list;
}

/**
 * Edición de una capa. Cada función aparece en una lista con su valor actual; al tocarla se
 * abre su ajuste, con un botón para volver a la lista.
 */
export function OverlayForm({ overlayId, autoFocus }: OverlayFormProps) {
  const overlay = useProjectStore((s) => s.overlays.find((o) => o.id === overlayId));
  const [section, setSection] = useState<OverlaySectionId | null>(null);
  const [fontsOpen, setFontsOpen] = useState(false);
  const [effectsOpen, setEffectsOpen] = useState(false);
  const formRef = useRef<HTMLDivElement>(null);
  // Al entrar o salir de un ajuste, el panel vuelve arriba.
  useEffect(() => {
    let el: HTMLElement | null = formRef.current?.parentElement ?? null;
    while (el && el.scrollHeight <= el.clientHeight) el = el.parentElement;
    el?.scrollTo({ top: 0 });
  }, [section]);
  // Otra capa: se vuelve a la lista.
  useEffect(() => {
    setSection(null);
    setFontsOpen(false);
    setEffectsOpen(false);
  }, [overlayId]);
  if (!overlay) return null;

  const list = overlayItems(overlay);
  const current = list.find((i) => i.id === section);

  if (current) {
    return (
      <div className="overlay-form" ref={formRef}>
        <button className="overlay-form__back" onClick={() => setSection(null)}>
          <ChevronLeft size={18} />
          <span>{current.label}</span>
        </button>
        <SectionBody id={current.id} overlay={overlay} />
      </div>
    );
  }

  return (
    <div className="overlay-form" ref={formRef}>
      {overlay.kind === 'text' && <TextInput overlay={overlay} autoFocus={autoFocus} />}
      <OverlayFunctionList
        overlay={overlay}
        onOpen={(id) => (id === 'font' ? setFontsOpen(true) : id === 'effect' ? setEffectsOpen(true) : setSection(id))}
      />
      {effectsOpen && <EffectPicker overlayId={overlay.id} onClose={() => setEffectsOpen(false)} />}
      {fontsOpen && overlay.kind === 'text' && (
        <FontPicker
          sample={overlay.text}
          value={overlay.font}
          onPick={(font) => useProjectStore.getState().updateOverlay(overlay.id, { font })}
          onClose={() => setFontsOpen(false)}
        />
      )}
      <p className="muted overlay-form__time">
        Se ve desde {formatTime(overlay.start)} durante {overlay.duration.toFixed(1)} s · cambia el tiempo desde sus
        bordes en la línea de tiempo
        {overlay.kind === 'effect'
          ? '. El efecto se aplica a todo lo que se ve debajo (video, textos e imágenes).'
          : ', y la posición arrastrándolo en la vista previa.'}
      </p>
    </div>
  );
}

/** El ajuste de una función (sin la lista). */
export function SectionBody({ id, overlay }: { id: OverlaySectionId; overlay: Overlay }) {
  if (overlay.kind === 'effect') {
    if (id === 'intensity') return <EffectIntensitySection overlay={overlay} />;
    if (id === 'speed') return <EffectSpeedSection overlay={overlay} />;
    return null;
  }
  switch (id) {
    case 'size':
      return <SizeSection overlay={overlay} />;
    case 'opacity':
      return <OpacitySection overlay={overlay} />;
    case 'blend':
      return <BlendSection overlay={overlay} />;
    case 'anim':
      return <AnimationSection overlay={overlay} />;
    case 'filter':
      return overlay.kind === 'text' ? null : <LayerFilterSection overlay={overlay} />;
    case 'chroma':
      return overlay.kind === 'text' ? null : <ChromaSection key={overlay.id} overlay={overlay} />;
  }
  if (overlay.kind === 'video') {
    if (id === 'volume') return <VolumeSection overlay={overlay} />;
    if (id === 'speed')
      return (
        <SpeedPicker
          speed={overlay.speed ?? 1}
          keepPitch={overlay.keepPitch !== false}
          onPick={(v) => useProjectStore.getState().setOverlaySpeed(overlay.id, v)}
          onKeepPitch={(v) => useProjectStore.getState().updateOverlay(overlay.id, { keepPitch: v ? undefined : false })}
        />
      );
    return null;
  }
  if (overlay.kind !== 'text') return null;
  const t: TextOverlay = overlay;
  switch (id) {
    case 'style':
      return <StyleSection overlay={t} />;
    case 'color':
      return <ColorSection overlay={t} />;
    case 'stroke':
      return <StrokeSection overlay={t} />;
    case 'shadow':
      return <ShadowSection overlay={t} />;
    case 'glow':
      return <GlowSection overlay={t} />;
    case 'bg':
      return <BackgroundSection overlay={t} />;
  }
}

export function TextInput({ overlay, autoFocus }: { overlay: TextOverlay; autoFocus?: boolean }) {
  const { beginEdit, updateOverlayLive } = useProjectStore.getState();
  return (
    <textarea
      className="overlay-form__text"
      aria-label="Texto"
      rows={2}
      value={overlay.text}
      autoFocus={autoFocus}
      onFocus={(e) => {
        beginEdit(); // una sola acción de deshacer por cada vez que se edita el texto
        if (autoFocus) e.currentTarget.select();
      }}
      onChange={(e) => updateOverlayLive(overlay.id, { text: e.target.value })}
    />
  );
}

/** Lista de funciones de una capa: cada fila muestra el valor actual y abre su ajuste. */
export function OverlayFunctionList({
  overlay,
  onOpen,
  compact,
}: {
  overlay: Overlay;
  onOpen: (id: OverlaySectionId) => void;
  compact?: boolean;
}) {
  return (
    <ul className={`prop-list ${compact ? 'prop-list--compact' : ''}`}>
      {overlayItems(overlay).map((i) => (
        <li key={i.id}>
          <button className="prop-list__item" onClick={() => onOpen(i.id)}>
            <span className="prop-list__icon">{i.icon}</span>
            <span className="prop-list__label">{i.label}</span>
            <span className="prop-list__value">{i.summary}</span>
            <ChevronRight size={16} className="prop-list__chevron" />
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * Celular: un ajuste suelto en la hoja lateral (la lista está en el panel de herramientas),
 * o solo el contenido del texto con section = 'text'.
 */
export function OverlaySectionPanel({
  overlayId,
  section,
  autoFocus,
}: {
  overlayId: string;
  section: OverlaySectionId | 'text';
  autoFocus?: boolean;
}) {
  const overlay = useProjectStore((s) => s.overlays.find((o) => o.id === overlayId));
  if (!overlay) return null;
  return (
    <div className="overlay-form">
      {section === 'text' ? (
        overlay.kind === 'text' && <TextInput overlay={overlay} autoFocus={autoFocus} />
      ) : (
        <SectionBody id={section} overlay={overlay} />
      )}
    </div>
  );
}

/** Filtro de color de una capa de imagen o video (el mismo editor que los clips). */
function LayerFilterSection({ overlay }: { overlay: Exclude<Overlay, TextOverlay | EffectOverlay> }) {
  const mediaId = overlay.kind === 'image' ? overlay.imageId : overlay.videoId;
  const thumbnail = useProjectStore((s) => s.media.find((m) => m.id === mediaId)?.thumbnail);
  return (
    <FilterEditor
      filter={overlay.filter}
      thumbnail={thumbnail}
      targetKey={overlay.id}
      onChange={(filter) => useProjectStore.getState().updateOverlayLive(overlay.id, { filter: filter ?? null })}
    />
  );
}
