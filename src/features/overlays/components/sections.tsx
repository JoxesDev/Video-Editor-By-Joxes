// SPDX-License-Identifier: GPL-3.0-or-later
// Ajustes de cada función de la lista de una capa (fuente, color, borde, sombra…).
import { useState, type ReactNode } from 'react';
import { AlignCenter, AlignLeft, AlignRight, ChevronRight, LogIn, LogOut, Play, Repeat } from 'lucide-react';
import { AnimationPicker, previewAnimation, type AnimSlot } from './AnimationPicker';
import {
  ANIM_IN_OUT,
  ANIM_LOOP,
  BLEND_MODES,
  type BlendMode,
  type OverlayAnimations,
  type TextBackground,
  type TextGlow,
  type TextShadow,
  type TextStroke,
  effectDef,
} from '@/engine';
import { MAX_VOLUME, useProjectStore, type EffectOverlay, type Overlay, type TextOverlay, type VideoOverlay } from '@/features/project';
import { ColorPicker, Slider, Toggle } from './controls';

/** Cambios con deshacer (set) y en vivo, sin historial (live: el control llama antes a beginEdit). */
function edit<T extends Overlay>(o: T) {
  const { updateOverlay, updateOverlayLive } = useProjectStore.getState();
  return {
    set: (patch: Partial<T>) => updateOverlay(o.id, patch as Partial<Overlay>),
    live: (patch: Partial<T>) => updateOverlayLive(o.id, patch as Partial<Overlay>),
  };
}

// --- Comunes (texto e imagen) ------------------------------------------------------------------

export function SizeSection({ overlay }: { overlay: Overlay }) {
  const { live } = edit(overlay);
  return <Slider label="Tamaño" min={0.2} max={4} step={0.05} value={overlay.scale} onChange={(scale) => live({ scale })} />;
}

export function OpacitySection({ overlay }: { overlay: Overlay }) {
  const { live } = edit(overlay);
  return (
    <Slider label="Opacidad" min={0.05} max={1} step={0.05} value={overlay.opacity} onChange={(opacity) => live({ opacity })} />
  );
}

export function BlendSection({ overlay }: { overlay: Overlay }) {
  const { set } = edit(overlay);
  const current = overlay.blend ?? 'normal';
  return (
    <>
      <p className="muted overlay-form__hint">Cómo se mezcla con el video que tiene debajo.</p>
      <div className="option-grid">
        {(Object.keys(BLEND_MODES) as BlendMode[]).map((m) => (
          <button key={m} className={`chip ${current === m ? 'is-active' : ''}`} onClick={() => set({ blend: m })}>
            {BLEND_MODES[m]}
          </button>
        ))}
      </div>
    </>
  );
}

// --- Video -------------------------------------------------------------------------------------

/** Volumen del sonido de una capa de video (0–200 %) y silenciar. */
export function VolumeSection({ overlay }: { overlay: VideoOverlay }) {
  const { set, live } = edit(overlay);
  const hasAudio = useProjectStore((s) => s.media.find((m) => m.id === overlay.videoId)?.info?.hasAudio ?? false);
  if (!hasAudio) return <p className="muted overlay-form__hint">Este video no tiene audio.</p>;
  return (
    <>
      <Slider label="Volumen" min={0} max={MAX_VOLUME} step={0.05} value={overlay.volume} onChange={(volume) => live({ volume })} />
      <Toggle label="Silenciar" checked={overlay.volume === 0} onChange={(mute) => set({ volume: mute ? 0 : 1 })} />
    </>
  );
}

const SLOTS: { id: AnimSlot; label: string; icon: ReactNode }[] = [
  { id: 'in', label: 'Entrada', icon: <LogIn size={18} /> },
  { id: 'loop', label: 'General', icon: <Repeat size={18} /> },
  { id: 'out', label: 'Salida', icon: <LogOut size={18} /> },
];

/** Entrada, general y salida en lista: cada fila abre la galería de animaciones. */
export function AnimationSection({ overlay }: { overlay: Overlay }) {
  const [open, setOpen] = useState<AnimSlot | null>(null);
  const anim: OverlayAnimations = overlay.anim ?? {};
  const name = (slot: AnimSlot) => {
    const a = anim[slot];
    if (!a) return 'Ninguna';
    return (slot === 'loop' ? ANIM_LOOP : ANIM_IN_OUT)[a.type as never] ?? a.type;
  };
  const any = !!(anim.in || anim.loop || anim.out);
  return (
    <>
      <ul className="prop-list">
        {SLOTS.map((s) => (
          <li key={s.id}>
            <button className="prop-list__item" onClick={() => setOpen(s.id)}>
              <span className="prop-list__icon">{s.icon}</span>
              <span className="prop-list__label">{s.label}</span>
              <span className={`prop-list__value ${anim[s.id] ? 'is-changed' : ''}`}>
                {name(s.id)}
                {anim[s.id] ? ` · ${anim[s.id]!.duration.toFixed(1)} s` : ''}
              </span>
              <ChevronRight size={16} className="prop-list__chevron" />
            </button>
          </li>
        ))}
      </ul>
      {any && (
        <button
          className="chip overlay-form__play"
          onClick={() => previewAnimation(overlay, anim.in ? 'in' : anim.loop ? 'loop' : 'out')}
        >
          <Play size={14} /> Ver animación
        </button>
      )}
      {open && <AnimationPicker overlay={overlay} initialSlot={open} onClose={() => setOpen(null)} />}
    </>
  );
}

// --- Solo texto ---------------------------------------------------------------------------------

export function StyleSection({ overlay }: { overlay: TextOverlay }) {
  const { set } = edit(overlay);
  return (
    <>
      <div className="chips">
        <button className={`chip ${overlay.bold ? 'is-active' : ''}`} onClick={() => set({ bold: !overlay.bold })}>
          <b>Negrita</b>
        </button>
        <button className={`chip ${overlay.italic ? 'is-active' : ''}`} onClick={() => set({ italic: !overlay.italic })}>
          <i>Cursiva</i>
        </button>
        <span className="chips__sep" />
        {(
          [
            ['left', <AlignLeft size={16} key="l" />, 'Izquierda'],
            ['center', <AlignCenter size={16} key="c" />, 'Centro'],
            ['right', <AlignRight size={16} key="r" />, 'Derecha'],
          ] as const
        ).map(([align, icon, label]) => (
          <button
            key={align}
            className={`chip chip--icon ${overlay.align === align ? 'is-active' : ''}`}
            aria-label={`Alinear a la ${label.toLowerCase()}`}
            title={label}
            onClick={() => set({ align })}
          >
            {icon}
          </button>
        ))}
      </div>
    </>
  );
}

export function ColorSection({ overlay }: { overlay: TextOverlay }) {
  const { set, live } = edit(overlay);
  return <ColorPicker value={overlay.color} onPick={(color) => set({ color })} onLive={(color) => live({ color })} />;
}

/**
 * Ajustes de un efecto con interruptor (borde, sombra, brillo, fondo). Tocar cualquier ajuste
 * enciende el efecto, para que se vea el cambio enseguida.
 */
function useEffectEdit<K extends 'stroke' | 'shadow' | 'glow' | 'bg'>(overlay: TextOverlay, key: K) {
  const { set, live } = edit(overlay);
  const value = overlay[key];
  return {
    value,
    toggle: (enabled: boolean) => set({ [key]: { ...value, enabled } } as Partial<TextOverlay>),
    set: (patch: Partial<TextOverlay[K]>) => set({ [key]: { ...value, ...patch, enabled: true } } as Partial<TextOverlay>),
    live: (patch: Partial<TextOverlay[K]>) => live({ [key]: { ...value, ...patch, enabled: true } } as Partial<TextOverlay>),
  };
}

export function StrokeSection({ overlay }: { overlay: TextOverlay }) {
  const e = useEffectEdit(overlay, 'stroke');
  const v: TextStroke = e.value;
  return (
    <>
      <Toggle label="Borde" checked={v.enabled} onChange={e.toggle} />
      <ColorPicker value={v.color} onPick={(color) => e.set({ color })} onLive={(color) => e.live({ color })} />
      <Slider label="Grosor" min={0.02} max={0.4} step={0.01} value={v.width} format={(w) => `${Math.round(w * 100)}`} onChange={(width) => e.live({ width })} />
    </>
  );
}

export function ShadowSection({ overlay }: { overlay: TextOverlay }) {
  const e = useEffectEdit(overlay, 'shadow');
  const v: TextShadow = e.value;
  return (
    <>
      <Toggle label="Sombra" checked={v.enabled} onChange={e.toggle} />
      <ColorPicker value={v.color} onPick={(color) => e.set({ color })} onLive={(color) => e.live({ color })} />
      <Slider label="Opacidad" min={0.05} max={1} step={0.05} value={v.opacity} onChange={(opacity) => e.live({ opacity })} />
      <Slider label="Distancia" min={0} max={0.5} step={0.01} value={v.distance} format={(d) => `${Math.round(d * 100)}`} onChange={(distance) => e.live({ distance })} />
      <Slider label="Ángulo" min={0} max={359} step={1} value={v.angle} format={(a) => `${Math.round(a)}°`} onChange={(angle) => e.live({ angle })} />
      <Slider label="Difuminar" min={0} max={1} step={0.05} value={v.blur} onChange={(blur) => e.live({ blur })} />
    </>
  );
}

export function GlowSection({ overlay }: { overlay: TextOverlay }) {
  const e = useEffectEdit(overlay, 'glow');
  const v: TextGlow = e.value;
  return (
    <>
      <Toggle label="Brillo" checked={v.enabled} onChange={e.toggle} />
      <ColorPicker value={v.color} onPick={(color) => e.set({ color })} onLive={(color) => e.live({ color })} />
      <Slider label="Tamaño" min={0} max={1} step={0.05} value={v.size} onChange={(size) => e.live({ size })} />
      <Slider label="Intensidad" min={0.1} max={1} step={0.05} value={v.intensity} onChange={(intensity) => e.live({ intensity })} />
    </>
  );
}

export function BackgroundSection({ overlay }: { overlay: TextOverlay }) {
  const e = useEffectEdit(overlay, 'bg');
  const v: TextBackground = e.value;
  return (
    <>
      <Toggle label="Fondo" checked={v.enabled} onChange={e.toggle} />
      <ColorPicker value={v.color} onPick={(color) => e.set({ color })} onLive={(color) => e.live({ color })} />
      <Slider label="Opacidad" min={0.05} max={1} step={0.05} value={v.opacity} onChange={(opacity) => e.live({ opacity })} />
      <Slider label="Redondeo" min={0} max={1} step={0.05} value={v.radius} onChange={(radius) => e.live({ radius })} />
      <Slider label="Margen" min={0.1} max={1} step={0.05} value={v.padding} onChange={(padding) => e.live({ padding })} />
    </>
  );
}

// --- Efectos -----------------------------------------------------------------------------------

export function EffectIntensitySection({ overlay }: { overlay: EffectOverlay }) {
  const { live } = edit(overlay);
  const label = effectDef(overlay.effect)?.knob ?? 'Intensidad';
  return (
    <Slider label={label} min={0.05} max={1} step={0.05} value={overlay.intensity} onChange={(intensity) => live({ intensity })} />
  );
}

export function EffectSpeedSection({ overlay }: { overlay: EffectOverlay }) {
  const { live } = edit(overlay);
  return (
    <Slider
      label="Velocidad"
      min={0.25}
      max={3}
      step={0.05}
      value={overlay.speed}
      format={(v) => `${v.toFixed(2).replace(/0$/, '')}×`}
      onChange={(speed) => live({ speed })}
    />
  );
}
