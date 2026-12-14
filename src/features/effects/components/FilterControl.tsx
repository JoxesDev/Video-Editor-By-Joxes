// SPDX-License-Identifier: GPL-3.0-or-later
import { useState } from 'react';
import { ChevronRight, SlidersHorizontal } from 'lucide-react';
import { FILTER_PRESETS, NEUTRAL_FILTER, isNeutralFilter, type FilterSettings } from '@/engine';
import { useProjectStore } from '@/features/project';
import { FilterPicker } from './FilterPicker';

type Adjust = 'brightness' | 'contrast' | 'saturation' | 'temperature';

const SLIDERS: { key: Adjust; label: string }[] = [
  { key: 'brightness', label: 'Brillo' },
  { key: 'contrast', label: 'Contraste' },
  { key: 'saturation', label: 'Saturación' },
  { key: 'temperature', label: 'Temperatura' },
];

/**
 * Filtro de color del clip: un botón abre la ventana con todos los filtros (con miniatura) y
 * debajo están la intensidad del filtro y los ajustes personalizados.
 */
export function FilterControl({ clipId, compact = false }: { clipId: string; compact?: boolean }) {
  const filter = useProjectStore((s) => s.clips.find((c) => c.id === clipId)?.filter) ?? NEUTRAL_FILTER;
  const thumbnail = useProjectStore((s) => {
    const clip = s.clips.find((c) => c.id === clipId);
    return s.media.find((m) => m.id === clip?.mediaId)?.thumbnail;
  });
  const { beginEdit, updateClipLive } = useProjectStore.getState();
  const [open, setOpen] = useState(false);
  const set = (patch: Partial<FilterSettings>) => updateClipLive(clipId, { filter: { ...filter, ...patch } });
  const preset = FILTER_PRESETS.find((p) => p.id === filter.preset) ?? FILTER_PRESETS[0];
  const amount = filter.amount ?? 1;

  return (
    <div className={`filter-control${compact ? ' filter-control--compact' : ''}`}>
      <button className="filter-current" onClick={() => setOpen(true)}>
        <SlidersHorizontal size={20} />
        <span className="filter-current__text">
          <span className="filter-current__label">Filtro</span>
          <span className="filter-current__name">{preset.label}</span>
        </span>
        <span className="filter-current__action">
          Ver filtros <ChevronRight size={16} />
        </span>
      </button>

      {preset.id !== 'none' && (
        <label className="overlay-form__slider">
          <span>Intensidad</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={amount}
            onPointerDown={beginEdit}
            onChange={(e) => set({ amount: Number(e.target.value) })}
          />
          <span className="overlay-form__value">{Math.round(amount * 100)}%</span>
        </label>
      )}

      <div className="overlay-form__label">Personalizar</div>
      <div className="filter-control__grid">
        {SLIDERS.map(({ key, label }) => (
          <label key={key} className="filter-control__row">
            <span>{label}</span>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.05}
              value={filter[key]}
              onPointerDown={beginEdit}
              onChange={(e) => set({ [key]: Number(e.target.value) })}
              onDoubleClick={() => {
                beginEdit();
                set({ [key]: 0 });
              }}
            />
            <span className="filter-control__value">{Math.round(filter[key] * 100)}</span>
          </label>
        ))}
      </div>
      {!isNeutralFilter(filter) && (
        <button
          className="link-btn"
          onClick={() => {
            beginEdit();
            updateClipLive(clipId, { filter: undefined });
          }}
        >
          Quitar filtro
        </button>
      )}

      {open && (
        <FilterPicker
          thumbnail={thumbnail}
          value={filter.preset}
          onPick={(id) => {
            beginEdit();
            set({ preset: id, amount: 1 });
          }}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
