// SPDX-License-Identifier: GPL-3.0-or-later
// Ventana de filtros: cada filtro con su miniatura sobre el cuadro del clip.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import {
  FILTER_CATEGORIES,
  FILTER_PRESETS,
  NEUTRAL_FILTER,
  filterPreview,
  sampleFilterImage,
  type FilterCategory,
  type FilterPresetId,
} from '@/engine';

interface FilterPickerProps {
  /** Miniatura del clip (data URL); sin ella se usa un paisaje de ejemplo. */
  thumbnail?: string;
  value: FilterPresetId;
  onPick: (preset: FilterPresetId) => void;
  onClose: () => void;
}

type Filter = FilterCategory | 'all';

/** Miniaturas ya calculadas por imagen, para no repetirlas al volver a abrir la ventana. */
const cache = new Map<string, Map<FilterPresetId, string>>();

/** Calcula las miniaturas de a poco (sin trabar la interfaz) y avisa a medida que salen. */
function usePreviews(thumbnail: string | undefined) {
  const key = thumbnail ?? 'sample';
  const [, rerender] = useState(0);
  useEffect(() => {
    let alive = true;
    let map = cache.get(key);
    if (!map) {
      map = new Map();
      cache.clear(); // solo la del clip actual: cuidan la memoria del iPhone
      cache.set(key, map);
    }
    const run = (img: CanvasImageSource & { width: number; height: number }) => {
      const pending = FILTER_PRESETS.filter((p) => !map!.has(p.id));
      const step = () => {
        if (!alive) return;
        for (const p of pending.splice(0, 4)) map!.set(p.id, filterPreview(img, { ...NEUTRAL_FILTER, preset: p.id }));
        rerender((n) => n + 1);
        if (pending.length) setTimeout(step, 16);
      };
      step();
    };
    if (thumbnail) {
      const img = new Image();
      img.onload = () => run(img);
      img.onerror = () => run(sampleFilterImage());
      img.src = thumbnail;
    } else run(sampleFilterImage());
    return () => {
      alive = false;
    };
  }, [key, thumbnail]);
  return cache.get(key);
}

export function FilterPicker({ thumbnail, value, onPick, onClose }: FilterPickerProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const previews = usePreviews(thumbnail);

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

  const presets = FILTER_PRESETS.filter((p) => filter === 'all' || p.category === filter || p.id === 'none');

  return createPortal(
    <div className="font-picker-backdrop" onClick={onClose}>
      <section className="font-picker" role="dialog" aria-label="Elegir filtro" onClick={(e) => e.stopPropagation()}>
        <header className="font-picker__header">
          <h2 className="font-picker__title">Filtros</h2>
          <button className="btn btn--primary font-picker__done" onClick={onClose}>
            <Check size={18} /> Listo
          </button>
        </header>
        <div className="font-picker__tabs">
          {[{ id: 'all' as Filter, label: 'Todos' }, ...FILTER_CATEGORIES].map((c) => (
            <button key={c.id} className={`chip ${filter === c.id ? 'is-active' : ''}`} onClick={() => setFilter(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
        <div className="font-picker__grid filter-picker__grid">
          {presets.map((p) => {
            const src = previews?.get(p.id);
            return (
              <button
                key={p.id}
                className={`filter-card ${value === p.id ? 'is-active' : ''}`}
                aria-pressed={value === p.id}
                onClick={() => onPick(p.id)}
              >
                {src ? <img className="filter-card__img" src={src} alt="" /> : <span className="filter-card__img filter-card__img--empty" />}
                <span className="filter-card__name">{p.label}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>,
    document.body,
  );
}
