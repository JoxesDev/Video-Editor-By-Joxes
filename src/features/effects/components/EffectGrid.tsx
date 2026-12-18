// SPDX-License-Identifier: GPL-3.0-or-later
// Cuadrícula de efectos con miniaturas (la usan la ventana de efectos y la biblioteca de escritorio).
import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import {
  EFFECTS,
  EFFECT_CATEGORIES,
  drawEffectPreview,
  effectThumbnail,
  sampleFilterImage,
  type EffectCategory,
  type EffectId,
} from '@/engine';
import { clipAtTime, layoutClips, useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';

type Img = CanvasImageSource & { width: number; height: number };
export type EffectFilter = EffectCategory | 'all';

/** Tipo de dato del arrastre de un efecto hacia la línea de tiempo. */
export const EFFECT_DRAG_TYPE = 'application/x-joxes-effect';

/** Miniatura del clip que está bajo el cursor (o el primero), para ver los efectos sobre él. */
function useClipThumbnail(): string | undefined {
  return useProjectStore((s) => {
    const placed = layoutClips(s.clips);
    const clip = clipAtTime(placed, usePlaybackStore.getState().currentTime) ?? placed[0];
    return clip ? s.media.find((m) => m.id === clip.mediaId)?.thumbnail : undefined;
  });
}

/** Imagen base de las miniaturas (la del clip o un paisaje de ejemplo). */
function useBaseImage(thumbnail: string | undefined): Img | null {
  const [img, setImg] = useState<Img | null>(null);
  useEffect(() => {
    let alive = true;
    if (!thumbnail) {
      setImg(sampleFilterImage(192, 108));
      return;
    }
    const el = new Image();
    el.onload = () => alive && setImg(el);
    el.onerror = () => alive && setImg(sampleFilterImage(192, 108));
    el.src = thumbnail;
    return () => {
      alive = false;
    };
  }, [thumbnail]);
  return img;
}

/** Miniaturas ya calculadas (solo las de la última imagen: cuidan la memoria del iPhone). */
const cache = { key: '', map: new Map<EffectId, string>() };

/** Calcula las miniaturas de a poco (sin trabar la interfaz). */
function useThumbnails(img: Img | null, key: string) {
  const [, rerender] = useState(0);
  useEffect(() => {
    if (!img) return;
    if (cache.key !== key) {
      cache.key = key;
      cache.map = new Map();
    }
    const map = cache.map;
    const pending = EFFECTS.filter((e) => !map.has(e.id));
    let alive = true;
    const step = () => {
      if (!alive) return;
      for (const e of pending.splice(0, 3)) map.set(e.id, effectThumbnail(img, e.id));
      rerender((n) => n + 1);
      if (pending.length) setTimeout(step, 16);
    };
    step();
    return () => {
      alive = false;
    };
  }, [img, key]);
  return cache.key === key ? cache.map : undefined;
}

interface EffectGridProps {
  value?: EffectId | null;
  onPick: (effect: EffectId) => void;
  /** Escritorio: se puede arrastrar a la línea de tiempo y la miniatura se anima al pasar el mouse. */
  desktop?: boolean;
}

/** Pestañas de categorías + cuadrícula de efectos. */
export function EffectGrid({ value, onPick, desktop }: EffectGridProps) {
  const [filter, setFilter] = useState<EffectFilter>('all');
  const thumbnail = useClipThumbnail();
  const img = useBaseImage(thumbnail);
  const thumbs = useThumbnails(img, thumbnail ?? 'sample');
  const list = EFFECTS.filter((e) => filter === 'all' || e.category === filter);

  return (
    <>
      <div className="font-picker__tabs effect-tabs">
        {[{ id: 'all' as EffectFilter, label: 'Todos' }, ...EFFECT_CATEGORIES].map((c) => (
          <button key={c.id} className={`chip ${filter === c.id ? 'is-active' : ''}`} onClick={() => setFilter(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="font-picker__grid filter-picker__grid effect-grid">
        {list.map((e) => (
          <button
            key={e.id}
            className={`filter-card effect-card ${value === e.id ? 'is-active' : ''}`}
            aria-pressed={value === e.id}
            title={desktop ? `${e.label}: clic para agregar en el cursor o arrástralo a la línea de tiempo` : undefined}
            draggable={desktop}
            onDragStart={(ev) => {
              ev.dataTransfer.setData(EFFECT_DRAG_TYPE, e.id);
              ev.dataTransfer.effectAllowed = 'copy';
            }}
            onClick={() => onPick(e.id)}
          >
            <span className="effect-card__media">
              {desktop && img ? (
                <HoverPreview img={img} effect={e.id} src={thumbs?.get(e.id)} />
              ) : thumbs?.get(e.id) ? (
                <img className="filter-card__img" src={thumbs.get(e.id)} alt="" draggable={false} />
              ) : (
                <span className="filter-card__img filter-card__img--empty" />
              )}
              {desktop && (
                <span className="effect-card__add" aria-hidden="true">
                  <Plus size={14} />
                </span>
              )}
            </span>
            <span className="filter-card__name">{e.label}</span>
          </button>
        ))}
      </div>
    </>
  );
}

/** Miniatura que se anima mientras el mouse está encima (como en CapCut). */
function HoverPreview({ img, effect, src }: { img: Img; effect: EffectId; src?: string }) {
  const [hover, setHover] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!hover || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const t0 = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      drawEffectPreview(ctx, img, effect, ((now - t0) / 1000) % 3);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [hover, img, effect]);

  return (
    <span className="effect-card__hover" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      {hover ? (
        <canvas ref={canvasRef} className="filter-card__img" width={192} height={108} />
      ) : src ? (
        <img className="filter-card__img" src={src} alt="" draggable={false} />
      ) : (
        <span className="filter-card__img filter-card__img--empty" />
      )}
    </span>
  );
}
