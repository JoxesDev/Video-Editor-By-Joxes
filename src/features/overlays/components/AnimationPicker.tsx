// SPDX-License-Identifier: GPL-3.0-or-later
// Galería de animaciones (estilo CapCut): panel lateral sin oscurecer el video, con cada
// animación moviéndose en su tarjeta. Al tocar una, se aplica y se reproduce sobre el video.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Ban, Check, Play } from 'lucide-react';
import {
  ANIM_CATEGORIES,
  DEFAULT_IN_OUT_DURATION,
  DEFAULT_LOOP_DURATION,
  animCatalog,
  inOutDurations,
  drawOverlay,
  sampleFilterImage,
  type AnimCategory,
  type CompositionOverlay,
  type OverlayAnimations,
} from '@/engine';
import { newImageOverlay, newTextOverlay, useProjectStore, type Overlay } from '@/features/project';
import { Slider } from './controls';
import { playSegment } from '@/features/preview';

export type AnimSlot = 'in' | 'loop' | 'out';

/**
 * Reproduce el tramo de la capa donde se ve la animación (al elegirla o con «Ver») y se detiene
 * en un punto donde la capa queda visible.
 */
export function previewAnimation(o: Overlay, slot: AnimSlot): void {
  const end = o.start + o.duration;
  const { din, dout } = inOutDurations(o.anim, o.duration);
  const period = o.anim?.loop?.duration ?? DEFAULT_LOOP_DURATION;
  const from = slot === 'out' ? Math.max(o.start, end - dout - 0.4) : o.start;
  const until = slot === 'in' ? o.start + din + 0.3 : slot === 'loop' ? Math.min(end, o.start + Math.max(din + 0.3, period * 2)) : end;
  const rest = slot === 'out' ? Math.max(o.start, end - dout - 0.05) : Math.min(until, end - dout - 0.05);
  playSegment(from, until, Math.max(o.start, rest));
}

const SLOTS: { id: AnimSlot; label: string }[] = [
  { id: 'in', label: 'Entrada' },
  { id: 'loop', label: 'General' },
  { id: 'out', label: 'Salida' },
];

/** Tamaño interno de las tarjetas (px); se muestran a la mitad (pantallas retina). */
const CARD_W = 240;
const CARD_H = 135;
/** Ciclo de la vista previa de entradas/salidas (s): anima y se queda quieta un momento. */
const CYCLE = 1.9;
const SAMPLE_DUR = 0.8;

let sampleImage: HTMLCanvasElement | null = null;

/** Capa de muestra que se dibuja en una tarjeta. */
function sampleOverlay(slot: AnimSlot, type: string, text: boolean): CompositionOverlay {
  const anim: OverlayAnimations =
    slot === 'loop'
      ? { loop: { type: type as never, duration: DEFAULT_LOOP_DURATION } }
      : { [slot]: { type, duration: SAMPLE_DUR } };
  if (text) {
    const o = newTextOverlay('muestra', 0);
    o.text = type.startsWith('words-') ? 'Hola mundo' : 'Texto';
    o.scale = 3.1;
    o.duration = slot === 'loop' ? 1e6 : CYCLE - 0.3;
    o.anim = anim;
    return o;
  }
  const o = newImageOverlay('muestra', 'muestra', 0);
  o.scale = 1.4;
  o.duration = slot === 'loop' ? 1e6 : CYCLE - 0.3;
  o.anim = anim;
  return o;
}

/** Instante de la capa de muestra: el bucle sigue; entrada y salida se repiten cada CYCLE s. */
const sampleTime = (slot: AnimSlot, elapsed: number) => (slot === 'loop' ? elapsed : elapsed % CYCLE);

interface AnimationPickerProps {
  overlay: Overlay;
  initialSlot?: AnimSlot;
  onClose: () => void;
}

export function AnimationPicker({ overlay: initial, initialSlot = 'in', onClose }: AnimationPickerProps) {
  const overlay = useProjectStore((s) => s.overlays.find((o) => o.id === initial.id)) ?? initial;
  const [slot, setSlot] = useState<AnimSlot>(initialSlot);
  const [filter, setFilter] = useState<AnimCategory | 'all'>('all');
  const isText = overlay.kind === 'text';
  const anim: OverlayAnimations = overlay.anim ?? {};
  const current = anim[slot] ?? null;

  const list = useMemo(
    () => animCatalog(slot, isText).filter((a) => filter === 'all' || a.category === filter),
    [slot, isText, filter],
  );
  const categories = ANIM_CATEGORIES.filter((c) => isText || c.id !== 'letters');

  // Escape cierra solo esta ventana (no la hoja de atrás).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const pick = (type: string | null) => {
    const { updateOverlay } = useProjectStore.getState();
    const duration = current?.duration ?? (slot === 'loop' ? DEFAULT_LOOP_DURATION : DEFAULT_IN_OUT_DURATION);
    updateOverlay(overlay.id, { anim: { ...anim, [slot]: type ? { type, duration } : null } as OverlayAnimations });
    // Se ve enseguida sobre el video (con la capa ya actualizada).
    const fresh = useProjectStore.getState().overlays.find((x) => x.id === overlay.id);
    if (type && fresh) previewAnimation(fresh, slot);
  };

  const setDuration = (duration: number) =>
    current &&
    useProjectStore
      .getState()
      .updateOverlayLive(overlay.id, { anim: { ...anim, [slot]: { ...current, duration } } as OverlayAnimations });

  return createPortal(
    <div className="font-picker-backdrop" onClick={onClose}>
      <section className="font-picker anim-picker" role="dialog" aria-label="Elegir animación" onClick={(e) => e.stopPropagation()}>
        <header className="font-picker__header">
          <h2 className="font-picker__title">Animaciones</h2>
          <button className="btn btn--primary font-picker__done" onClick={onClose}>
            <Check size={18} /> Listo
          </button>
          <div className="segmented anim-picker__slots" role="tablist">
            {SLOTS.map((s) => (
              <button
                key={s.id}
                role="tab"
                aria-selected={slot === s.id}
                className={`segmented__item ${slot === s.id ? 'is-active' : ''}`}
                onClick={() => {
                  setSlot(s.id);
                  setFilter('all');
                }}
              >
                {s.label}
                {anim[s.id] && <span className="segmented__dot" aria-label="(activa)" />}
              </button>
            ))}
          </div>
        </header>
        <div className="font-picker__tabs">
          {[{ id: 'all' as const, label: 'Todas' }, ...categories].map((c) => (
            <button key={c.id} className={`chip ${filter === c.id ? 'is-active' : ''}`} onClick={() => setFilter(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
        <AnimGrid
          key={slot}
          slot={slot}
          text={isText}
          items={list}
          value={current?.type ?? null}
          onPick={pick}
        />
        <footer className="anim-picker__footer">
          {current ? (
            <>
              <Slider
                label={slot === 'loop' ? 'Vuelta' : 'Duración'}
                min={slot === 'loop' ? 0.3 : 0.1}
                max={slot === 'loop' ? 4 : 2}
                step={0.1}
                value={current.duration}
                format={(v) => `${v.toFixed(1)} s`}
                onChange={setDuration}
              />
              <button className="chip overlay-form__play" onClick={() => previewAnimation(overlay, slot)}>
                <Play size={14} /> Ver en el video
              </button>
            </>
          ) : (
            <p className="muted anim-picker__note">Toca una animación para aplicarla y verla en el video.</p>
          )}
        </footer>
      </section>
    </div>,
    document.body,
  );
}

interface AnimGridProps {
  slot: AnimSlot;
  text: boolean;
  items: { id: string; label: string }[];
  value: string | null;
  onPick: (type: string | null) => void;
}

/**
 * Cuadrícula de tarjetas animadas. Un solo ciclo de dibujo (≈30 cuadros por segundo) mueve solo
 * las tarjetas que se ven en pantalla, para cuidar la batería y el procesador del iPhone.
 */
function AnimGrid({ slot, text, items, value, onPick }: AnimGridProps) {
  const gridRef = useRef<HTMLDivElement>(null);
  const canvases = useRef(new Map<string, HTMLCanvasElement>());
  const visible = useRef(new Set<string>());

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    sampleImage ??= sampleFilterImage(160, 90);
    const img = sampleImage;
    const samples = new Map<string, CompositionOverlay>();
    const sampleOf = (type: string) => {
      let o = samples.get(type);
      if (!o) samples.set(type, (o = sampleOverlay(slot, type, text)));
      return o;
    };
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.anim!;
          if (e.isIntersecting) visible.current.add(id);
          else visible.current.delete(id);
        }
      },
      { root: grid },
    );
    grid.querySelectorAll<HTMLElement>('[data-anim]').forEach((el) => observer.observe(el));

    const t0 = performance.now();
    let last = 0;
    let raf = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 32) return;
      last = now;
      const t = sampleTime(slot, (now - t0) / 1000);
      for (const id of visible.current) {
        const c = canvases.current.get(id);
        const ctx = c?.getContext('2d');
        if (!ctx) continue;
        ctx.clearRect(0, 0, CARD_W, CARD_H);
        drawOverlay(ctx, sampleOf(id), CARD_W, CARD_H, () => img, t);
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      visible.current.clear();
    };
  }, [slot, text, items]);

  return (
    <div ref={gridRef} className="font-picker__grid anim-grid">
      <button className={`anim-card ${!value ? 'is-active' : ''}`} aria-pressed={!value} onClick={() => onPick(null)}>
        <span className="anim-card__media anim-card__none">
          <Ban size={26} />
        </span>
        <span className="anim-card__name">Ninguna</span>
      </button>
      {items.map((a) => (
        <button
          key={a.id}
          data-anim={a.id}
          className={`anim-card ${value === a.id ? 'is-active' : ''}`}
          aria-pressed={value === a.id}
          onClick={() => onPick(a.id)}
        >
          <canvas
            className="anim-card__media"
            width={CARD_W}
            height={CARD_H}
            ref={(el) => {
              if (el) canvases.current.set(a.id, el);
              else canvases.current.delete(a.id);
            }}
          />
          <span className="anim-card__name">{a.label}</span>
        </button>
      ))}
    </div>
  );
}
