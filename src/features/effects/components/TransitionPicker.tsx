// SPDX-License-Identifier: GPL-3.0-or-later
// Galería de transiciones (estilo CapCut): panel lateral sin oscurecer el video, con miniaturas
// hechas con los dos clips. La elegida se mueve en su tarjeta (y en escritorio, la que está bajo
// el mouse); al tocar una, se aplica y se reproduce sobre el video.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Ban, Check, CopyCheck, Play } from 'lucide-react';
import {
  DEFAULT_TRANSITION,
  MAX_TRANSITION,
  MIN_TRANSITION,
  TRANSITIONS,
  TRANSITION_CARDS,
  transitionGroup,
  TRANSITION_CATEGORIES,
  drawTransitionPreview,
  sampleFilterImage,
  transitionThumbnail,
  type TransitionCategory,
  type TransitionType,
} from '@/engine';
import { layoutClips, useProjectStore } from '@/features/project';
import { playSegment, usePlaybackStore } from '@/features/preview';
import { useIsDesktop } from '@/shared/hooks/useIsDesktop';

type Img = CanvasImageSource & { width: number; height: number };

/** Reproduce la transición de entrada del clip sobre el video y deja el cursor a la mitad. */
export function previewTransition(clipId: string): void {
  const placed = layoutClips(useProjectStore.getState().clips);
  const clip = placed.find((c) => c.id === clipId);
  if (!clip || clip.transitionDuration <= 0) return;
  const d = clip.transitionDuration;
  playSegment(Math.max(0, clip.start - 0.4), clip.start + d + 0.4, clip.start + d / 2);
}

/** Pone la misma transición (tipo y duración) entre todos los clips. */
export function applyTransitionToAll(type: TransitionType, duration: number): void {
  const { clips, beginEdit, updateClipLive } = useProjectStore.getState();
  beginEdit();
  clips.forEach((c, i) => {
    if (i > 0) updateClipLive(c.id, { transition: { type, duration } });
  });
}

let sampleA: HTMLCanvasElement | null = null;
let sampleB: HTMLCanvasElement | null = null;

/** Imágenes de ejemplo cuando un clip no tiene miniatura: el paisaje y una versión nocturna. */
function samples(): [HTMLCanvasElement, HTMLCanvasElement] {
  if (!sampleA || !sampleB) {
    sampleA = sampleFilterImage(192, 108);
    sampleB = document.createElement('canvas');
    sampleB.width = 192;
    sampleB.height = 108;
    const ctx = sampleB.getContext('2d')!;
    ctx.translate(192, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(sampleA, 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'hue';
    ctx.fillStyle = '#7c3aed';
    ctx.fillRect(0, 0, 192, 108);
  }
  return [sampleA, sampleB];
}

function useImage(src: string | undefined, fallback: () => Img): Img | null {
  const [img, setImg] = useState<Img | null>(null);
  useEffect(() => {
    let alive = true;
    if (!src) {
      setImg(fallback());
      return;
    }
    const el = new Image();
    el.onload = () => alive && setImg(el);
    el.onerror = () => alive && setImg(fallback());
    el.src = src;
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);
  return img;
}

/** Miniaturas ya calculadas (solo las del último par de clips: cuidan la memoria del iPhone). */
const cache = { key: '', map: new Map<TransitionType, string>() };

function useThumbnails(a: Img | null, b: Img | null, key: string) {
  const [, rerender] = useState(0);
  useEffect(() => {
    if (!a || !b) return;
    if (cache.key !== key) {
      cache.key = key;
      cache.map = new Map();
    }
    const map = cache.map;
    const pending = TRANSITIONS.filter((t) => !map.has(t.id));
    let alive = true;
    const step = () => {
      if (!alive) return;
      for (const t of pending.splice(0, 3)) map.set(t.id, transitionThumbnail(a, b, t.id));
      rerender((n) => n + 1);
      if (pending.length) setTimeout(step, 16);
    };
    step();
    return () => {
      alive = false;
    };
  }, [a, b, key]);
  return cache.key === key ? cache.map : undefined;
}

interface TransitionPickerProps {
  clipId: string;
  onClose: () => void;
}

interface TransitionGridProps {
  /** Clip que recibe la transición (para las miniaturas: el anterior y este). */
  clipId: string | null;
  value: TransitionType | null;
  onPick: (type: TransitionType | null) => void;
  /** Escritorio: la miniatura se anima con el mouse encima y no hay tarjeta «Ninguna». */
  library?: boolean;
}

/** Pestañas de categorías + cuadrícula de transiciones con miniaturas. */
export function TransitionGrid({ clipId, value, onPick, library }: TransitionGridProps) {
  const desktop = useIsDesktop();
  const [filter, setFilter] = useState<TransitionCategory | 'all'>('all');
  const [hover, setHover] = useState<TransitionType | null>(null);
  const clips = useProjectStore((s) => s.clips);
  const media = useProjectStore((s) => s.media);
  const index = clips.findIndex((c) => c.id === clipId);
  const thumbA = index > 0 ? media.find((m) => m.id === clips[index - 1].mediaId)?.thumbnail : undefined;
  const thumbB = index > 0 ? media.find((m) => m.id === clips[index].mediaId)?.thumbnail : undefined;
  const imgA = useImage(thumbA, () => samples()[0]);
  const imgB = useImage(thumbB, () => samples()[1]);
  const thumbs = useThumbnails(imgA, imgB, `${thumbA ?? 'a'}|${thumbB ?? 'b'}`);
  const list = TRANSITION_CARDS.filter((t) => filter === 'all' || t.category === filter || (filter === 'popular' && t.popular));
  const animating = desktop && hover ? hover : value;

  return (
    <>
      <div className="font-picker__tabs effect-tabs">
        {[{ id: 'all' as const, label: 'Todas' }, ...TRANSITION_CATEGORIES].map((c) => (
          <button key={c.id} className={`chip ${filter === c.id ? 'is-active' : ''}`} onClick={() => setFilter(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      <div className="font-picker__grid filter-picker__grid effect-grid anim-grid">
        {!library && (
          <button className={`filter-card effect-card ${!value ? 'is-active' : ''}`} aria-pressed={!value} onClick={() => onPick(null)}>
            <span className="filter-card__img anim-card__none">
              <Ban size={26} />
            </span>
            <span className="filter-card__name">Ninguna</span>
          </button>
        )}
        {list.map((t) => {
          // Una tarjeta con direcciones muestra (y conserva) la dirección elegida.
          const chosen = value && t.members?.includes(value) ? value : null;
          const shown = chosen ?? t.id;
          const active = value === t.id || !!chosen;
          return (
          <button
            key={t.id}
            className={`filter-card effect-card ${active ? 'is-active' : ''}`}
            aria-pressed={active}
            title={library ? `${t.label}: clic para ponerla en la unión de clips elegida` : undefined}
            onClick={() => onPick(shown)}
            onMouseEnter={desktop ? () => setHover(t.id) : undefined}
            onMouseLeave={desktop ? () => setHover((h) => (h === t.id ? null : h)) : undefined}
          >
            <span className="effect-card__media">
              {(animating === t.id || (!!chosen && animating === chosen)) && imgA && imgB ? (
                <LivePreview a={imgA} b={imgB} type={shown} />
              ) : thumbs?.get(shown) ? (
                <img className="filter-card__img" src={thumbs.get(shown)} alt="" draggable={false} />
              ) : (
                <span className="filter-card__img filter-card__img--empty" />
              )}
            </span>
            <span className="filter-card__name">{t.label}</span>
          </button>
          );
        })}
      </div>
    </>
  );
}

/** Botones para cambiar la dirección (o el sentido) de la transición de un clip, si tiene. */
export function TransitionDirection({ clipId }: { clipId: string }) {
  const type = useProjectStore((s) => s.clips.find((c) => c.id === clipId)?.transition?.type);
  const group = type ? transitionGroup(type) : undefined;
  if (!type || !group) return null;
  return (
    <div className="transition-direction">
      <span className="transition-direction__label">{group.option}</span>
      <div className="chips">
        {group.members.map((m) => (
          <button
            key={m.id}
            className={`chip ${m.id === type ? 'is-active' : ''}`}
            aria-pressed={m.id === type}
            onClick={() => {
              const { clips, beginEdit, updateClipLive } = useProjectStore.getState();
              const tr = clips.find((c) => c.id === clipId)?.transition;
              if (!tr || tr.type === m.id) return;
              beginEdit();
              updateClipLive(clipId, { transition: { ...tr, type: m.id } });
              previewTransition(clipId);
            }}
          >
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function TransitionPicker({ clipId, onClose }: TransitionPickerProps) {
  const clips = useProjectStore((s) => s.clips);
  const index = clips.findIndex((c) => c.id === clipId);
  const clip = clips[index];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  if (!clip || index === 0) return null;
  const tr = clip.transition;
  const placed = layoutClips(clips)[index];

  const pick = (type: TransitionType | null) => {
    const { beginEdit, updateClipLive } = useProjectStore.getState();
    beginEdit();
    updateClipLive(clipId, { transition: type ? { type, duration: tr?.duration ?? DEFAULT_TRANSITION } : undefined });
    if (type) previewTransition(clipId);
  };

  return createPortal(
    <div className="font-picker-backdrop" onClick={onClose}>
      <section className="font-picker anim-picker" role="dialog" aria-label="Elegir transición" onClick={(e) => e.stopPropagation()}>
        <header className="font-picker__header">
          <h2 className="font-picker__title">Transiciones</h2>
          <button className="btn btn--primary font-picker__done" onClick={onClose}>
            <Check size={18} /> Listo
          </button>
        </header>
        <TransitionGrid clipId={clipId} value={tr?.type ?? null} onPick={pick} />
        <footer className="anim-picker__footer">
          {tr ? (
            <>
              <TransitionDirection clipId={clipId} />
              <label className="overlay-form__slider">
                <span>Duración</span>
                <input
                  type="range"
                  min={MIN_TRANSITION}
                  max={MAX_TRANSITION}
                  step={0.1}
                  value={tr.duration}
                  onPointerDown={() => useProjectStore.getState().beginEdit()}
                  onChange={(e) =>
                    useProjectStore.getState().updateClipLive(clipId, { transition: { ...tr, duration: Number(e.target.value) } })
                  }
                  onPointerUp={() => previewTransition(clipId)}
                />
                <span className="overlay-form__value">{tr.duration.toFixed(1)} s</span>
              </label>
              {placed.transitionDuration + 0.05 < tr.duration && (
                <p className="muted anim-picker__note">
                  Se acorta a {placed.transitionDuration.toFixed(1)} s: no puede durar más que la mitad de un clip.
                </p>
              )}
              <div className="chips">
                <button className="chip overlay-form__play" onClick={() => previewTransition(clipId)}>
                  <Play size={14} /> Ver en el video
                </button>
                {clips.length > 2 && (
                  <button className="chip overlay-form__play" onClick={() => applyTransitionToAll(tr.type, tr.duration)}>
                    <CopyCheck size={14} /> Aplicar a todos
                  </button>
                )}
              </div>
            </>
          ) : (
            <p className="muted anim-picker__note">Toca una transición para aplicarla y verla en el video.</p>
          )}
        </footer>
      </section>
    </div>,
    document.body,
  );
}

/** Miniatura que se mueve en bucle (la transición elegida, o la que está bajo el mouse). */
function LivePreview({ a, b, type }: { a: Img; b: Img; type: TransitionType }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const t0 = performance.now();
    let raf = 0;
    let last = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (now - last < 32) return;
      last = now;
      // 0,4 s quieto en A, 1,2 s de transición, 0,4 s quieto en B.
      const t = ((now - t0) / 1000) % 2;
      drawTransitionPreview(ctx, a, b, type, Math.min(1, Math.max(0, (t - 0.4) / 1.2)));
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [a, b, type]);
  return <canvas ref={ref} className="filter-card__img" width={192} height={108} />;
}

/**
 * Escritorio: apartado de transiciones en el panel izquierdo (como en CapCut). Clic pone la
 * transición en la unión del clip elegido (o en la más cercana al cursor).
 */
export function TransitionLibrary() {
  const selectedClipId = useProjectStore((s) => s.selectedClipId);
  const clips = useProjectStore((s) => s.clips);
  const placed = useMemo(() => layoutClips(clips), [clips]);
  const selected = placed.findIndex((c) => c.id === selectedClipId);
  // La unión más cercana al cursor (se elige con un selector: solo se redibuja si cambia).
  const nearest = usePlaybackStore((s) => {
    let best = 1;
    for (let i = 2; i < placed.length; i++)
      if (Math.abs(placed[i].start - s.currentTime) < Math.abs(placed[best].start - s.currentTime)) best = i;
    return best;
  });
  const target = selected < 1 && placed.length > 1 ? nearest : selected;
  const clip = target > 0 ? placed[target] : null;

  return (
    <div className="effect-library">
      <p className="muted effect-library__hint">
        {clip
          ? `Clic para ponerla entre el clip ${target} y el ${target + 1}. Elige otro clip para cambiar la unión.`
          : 'Agrega al menos dos clips al video para usar transiciones.'}
      </p>
      <TransitionGrid
        library
        clipId={clip?.id ?? null}
        value={clip?.transition?.type ?? null}
        onPick={(type) => {
          if (!clip || !type) return;
          const { beginEdit, updateClipLive, selectClip } = useProjectStore.getState();
          beginEdit();
          updateClipLive(clip.id, { transition: { type, duration: clip.transition?.duration ?? DEFAULT_TRANSITION } });
          selectClip(clip.id);
          previewTransition(clip.id);
        }}
      />
    </div>
  );
}
