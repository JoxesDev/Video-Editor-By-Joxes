// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useState, type ReactNode } from 'react';
import {
  Aperture,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  Contrast,
  Droplets,
  Focus,
  Gauge,
  Moon,
  Palette,
  Rainbow,
  SlidersHorizontal,
  Sparkles,
  Sun,
  SunDim,
  Thermometer,
} from 'lucide-react';
import {
  FILTER_PRESETS,
  NEUTRAL_FILTER,
  adjustValue,
  isNeutralFilter,
  type FilterAdjustKey,
  type FilterSettings,
} from '@/engine';
import { useProjectStore } from '@/features/project';
import { FilterPicker } from './FilterPicker';

type RowId = FilterAdjustKey | 'amount';

interface Row {
  id: RowId;
  label: string;
  icon: ReactNode;
  min: number;
  max: number;
  /** Cómo se muestra el valor. */
  format: (v: number) => string;
  hint?: string;
}

const signed = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v * 100)}`;
const pct = (v: number) => `${Math.round(v * 100)}%`;

const ROWS: Row[] = [
  { id: 'amount', label: 'Intensidad', icon: <Gauge size={18} />, min: 0, max: 1, format: pct, hint: 'Fuerza del filtro elegido.' },
  { id: 'brightness', label: 'Brillo', icon: <Sun size={18} />, min: -1, max: 1, format: signed },
  { id: 'contrast', label: 'Contraste', icon: <Contrast size={18} />, min: -1, max: 1, format: signed },
  { id: 'saturation', label: 'Saturación', icon: <Droplets size={18} />, min: -1, max: 1, format: signed },
  { id: 'temperature', label: 'Temperatura', icon: <Thermometer size={18} />, min: -1, max: 1, format: signed, hint: 'Más azul (−) o más cálido (+).' },
  { id: 'tint', label: 'Tinte', icon: <Palette size={18} />, min: -1, max: 1, format: signed, hint: 'Más verde (−) o más magenta (+).' },
  { id: 'hue', label: 'Matiz', icon: <Rainbow size={18} />, min: -1, max: 1, format: (v) => `${Math.round(v * 180)}°`, hint: 'Gira todos los colores.' },
  { id: 'highlights', label: 'Luces', icon: <SunDim size={18} />, min: -1, max: 1, format: signed, hint: 'Aclara u oscurece solo las zonas claras.' },
  { id: 'shadows', label: 'Sombras', icon: <Moon size={18} />, min: -1, max: 1, format: signed, hint: 'Aclara u oscurece solo las zonas oscuras.' },
  { id: 'fade', label: 'Desvanecer', icon: <CircleDashed size={18} />, min: 0, max: 1, format: pct, hint: 'Negros lavados, aspecto de película.' },
  { id: 'vignette', label: 'Viñeta', icon: <Aperture size={18} />, min: 0, max: 1, format: pct, hint: 'Oscurece los bordes.' },
  { id: 'sharpen', label: 'Nitidez', icon: <Focus size={18} />, min: 0, max: 1, format: pct, hint: 'Realza los bordes y detalles.' },
  { id: 'grain', label: 'Grano', icon: <Sparkles size={18} />, min: 0, max: 1, format: pct, hint: 'Ruido de película.' },
];

const valueOf = (f: FilterSettings, id: RowId) => (id === 'amount' ? (f.amount ?? 1) : adjustValue(f, id));
const defaultOf = (id: RowId) => (id === 'amount' ? 1 : 0);

/** Filtro de color de un clip del video principal. */
export function FilterControl({ clipId, compact = false }: { clipId: string; compact?: boolean }) {
  const filter = useProjectStore((s) => s.clips.find((c) => c.id === clipId)?.filter);
  const thumbnail = useProjectStore((s) => {
    const clip = s.clips.find((c) => c.id === clipId);
    return s.media.find((m) => m.id === clip?.mediaId)?.thumbnail;
  });
  return (
    <FilterEditor
      filter={filter}
      thumbnail={thumbnail}
      targetKey={clipId}
      compact={compact}
      onChange={(f) => useProjectStore.getState().updateClipLive(clipId, { filter: f })}
    />
  );
}

interface FilterEditorProps {
  filter: FilterSettings | null | undefined;
  /** Imagen chica del material (para las miniaturas de la ventana de filtros). */
  thumbnail?: string;
  /** Cambia al editar otra cosa (vuelve a la lista). */
  targetKey: string;
  compact?: boolean;
  /** Cambio en vivo (sin historial; el editor llama antes a beginEdit). undefined = sin filtro. */
  onChange: (filter: FilterSettings | undefined) => void;
}

/**
 * Editor de un filtro de color (clips y capas): un botón abre la ventana con todos los filtros
 * (con miniatura) y debajo, en lista, la intensidad y los ajustes personalizados; cada fila
 * abre su deslizador.
 */
export function FilterEditor({ filter: value, thumbnail, targetKey, compact = false, onChange }: FilterEditorProps) {
  const filter = value ?? NEUTRAL_FILTER;
  const { beginEdit } = useProjectStore.getState();
  const [open, setOpen] = useState(false);
  const [row, setRow] = useState<RowId | null>(null);
  useEffect(() => setRow(null), [targetKey]);
  const set = (patch: Partial<FilterSettings>) => onChange({ ...filter, ...patch });
  const preset = FILTER_PRESETS.find((p) => p.id === filter.preset) ?? FILTER_PRESETS[0];
  const rows = ROWS.filter((r) => r.id !== 'amount' || preset.id !== 'none');
  const current = rows.find((r) => r.id === row);

  if (current) {
    const v = valueOf(filter, current.id);
    return (
      <div className={`filter-control${compact ? ' filter-control--compact' : ''}`}>
        <button className="overlay-form__back" onClick={() => setRow(null)}>
          <ChevronLeft size={18} />
          <span>{current.label}</span>
        </button>
        <div className="filter-adjust">
          <div className="filter-adjust__value">{current.format(v)}</div>
          <input
            className="filter-adjust__slider"
            type="range"
            aria-label={current.label}
            min={current.min}
            max={current.max}
            step={0.01}
            value={v}
            onPointerDown={beginEdit}
            onKeyDown={beginEdit}
            onChange={(e) => set({ [current.id]: Number(e.target.value) })}
          />
          {current.hint && <p className="muted overlay-form__hint">{current.hint}</p>}
          <button
            className="chip"
            disabled={v === defaultOf(current.id)}
            onClick={() => {
              beginEdit();
              set({ [current.id]: defaultOf(current.id) });
            }}
          >
            Restablecer
          </button>
        </div>
      </div>
    );
  }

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

      <div className="overlay-form__label">Personalizar</div>
      <ul className="prop-list">
        {rows.map((r) => {
          const v = valueOf(filter, r.id);
          return (
            <li key={r.id}>
              <button className="prop-list__item" onClick={() => setRow(r.id)}>
                <span className="prop-list__icon">{r.icon}</span>
                <span className="prop-list__label">{r.label}</span>
                <span className={`prop-list__value ${v !== defaultOf(r.id) ? 'is-changed' : ''}`}>{r.format(v)}</span>
                <ChevronRight size={16} className="prop-list__chevron" />
              </button>
            </li>
          );
        })}
      </ul>

      {!isNeutralFilter(filter) && (
        <button
          className="link-btn"
          onClick={() => {
            beginEdit();
            onChange(undefined);
          }}
        >
          Quitar filtro y ajustes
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
