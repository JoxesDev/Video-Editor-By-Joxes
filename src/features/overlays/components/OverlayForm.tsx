// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useState, type ReactNode } from 'react';
import {
  Blend,
  ChevronLeft,
  ChevronRight,
  Droplet,
  Maximize2,
  Palette,
  Sparkles,
  Square,
  SquareDashed,
  Sun,
  Type,
  Wand2,
} from 'lucide-react';
import { ANIM_IN_OUT, ANIM_LOOP, BLEND_MODES, FONTS } from '@/engine';
import { formatTime } from '@/shared/lib/time';
import { useProjectStore, type Overlay, type TextOverlay } from '@/features/project';
import { Dot } from './controls';
import {
  AnimationSection,
  BackgroundSection,
  BlendSection,
  ColorSection,
  FontSection,
  GlowSection,
  OpacitySection,
  ShadowSection,
  SizeSection,
  StrokeSection,
} from './sections';

interface OverlayFormProps {
  overlayId: string;
  /** Enfocar el texto al abrir (al crear un texto nuevo). */
  autoFocus?: boolean;
}

type SectionId = 'font' | 'color' | 'size' | 'opacity' | 'blend' | 'stroke' | 'shadow' | 'glow' | 'bg' | 'anim';

interface Item {
  id: SectionId;
  label: string;
  icon: ReactNode;
  /** Valor actual, para verlo sin entrar. */
  summary: ReactNode;
  textOnly?: boolean;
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

function items(o: Overlay): Item[] {
  const t = o.kind === 'text' ? o : null;
  const list: Item[] = [
    { id: 'font', label: 'Fuente', icon: <Type size={18} />, summary: t && FONTS[t.font]?.label, textOnly: true },
    { id: 'color', label: 'Color', icon: <Palette size={18} />, summary: t && <Dot color={t.color} />, textOnly: true },
    { id: 'size', label: 'Tamaño', icon: <Maximize2 size={18} />, summary: pct(o.scale) },
    { id: 'opacity', label: 'Opacidad', icon: <Droplet size={18} />, summary: pct(o.opacity) },
    { id: 'blend', label: 'Combinación', icon: <Blend size={18} />, summary: BLEND_MODES[o.blend ?? 'normal'] },
    { id: 'stroke', label: 'Borde', icon: <SquareDashed size={18} />, summary: t && onOff(t.stroke.enabled, t.stroke.color), textOnly: true },
    { id: 'shadow', label: 'Sombra', icon: <Sun size={18} />, summary: t && onOff(t.shadow.enabled, t.shadow.color), textOnly: true },
    { id: 'glow', label: 'Brillo', icon: <Sparkles size={18} />, summary: t && onOff(t.glow.enabled, t.glow.color), textOnly: true },
    { id: 'bg', label: 'Fondo', icon: <Square size={18} />, summary: t && onOff(t.bg.enabled, t.bg.color), textOnly: true },
    { id: 'anim', label: 'Animación', icon: <Wand2 size={18} />, summary: animSummary(o) },
  ];
  return list.filter((i) => !i.textOnly || t);
}

/**
 * Edición de una capa. Cada función aparece en una lista con su valor actual; al tocarla se
 * abre su ajuste, con un botón para volver a la lista.
 */
export function OverlayForm({ overlayId, autoFocus }: OverlayFormProps) {
  const overlay = useProjectStore((s) => s.overlays.find((o) => o.id === overlayId));
  const [section, setSection] = useState<SectionId | null>(null);
  // Otra capa: se vuelve a la lista.
  useEffect(() => setSection(null), [overlayId]);
  if (!overlay) return null;

  const list = items(overlay);
  const current = list.find((i) => i.id === section);

  if (current) {
    return (
      <div className="overlay-form">
        <button className="overlay-form__back" onClick={() => setSection(null)}>
          <ChevronLeft size={18} />
          <span>{current.label}</span>
        </button>
        <SectionBody id={current.id} overlay={overlay} />
      </div>
    );
  }

  return (
    <div className="overlay-form">
      {overlay.kind === 'text' && <TextInput overlay={overlay} autoFocus={autoFocus} />}
      <ul className="prop-list">
        {list.map((i) => (
          <li key={i.id}>
            <button className="prop-list__item" onClick={() => setSection(i.id)}>
              <span className="prop-list__icon">{i.icon}</span>
              <span className="prop-list__label">{i.label}</span>
              <span className="prop-list__value">{i.summary}</span>
              <ChevronRight size={16} className="prop-list__chevron" />
            </button>
          </li>
        ))}
      </ul>
      <p className="muted overlay-form__time">
        Se ve desde {formatTime(overlay.start)} durante {overlay.duration.toFixed(1)} s · cambia el tiempo desde sus
        bordes en la línea de tiempo, y la posición arrastrándolo en la vista previa.
      </p>
    </div>
  );
}

function SectionBody({ id, overlay }: { id: SectionId; overlay: Overlay }) {
  switch (id) {
    case 'size':
      return <SizeSection overlay={overlay} />;
    case 'opacity':
      return <OpacitySection overlay={overlay} />;
    case 'blend':
      return <BlendSection overlay={overlay} />;
    case 'anim':
      return <AnimationSection overlay={overlay} />;
  }
  if (overlay.kind !== 'text') return null;
  const t: TextOverlay = overlay;
  switch (id) {
    case 'font':
      return <FontSection overlay={t} />;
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

function TextInput({ overlay, autoFocus }: { overlay: TextOverlay; autoFocus?: boolean }) {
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
