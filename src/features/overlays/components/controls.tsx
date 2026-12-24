// SPDX-License-Identifier: GPL-3.0-or-later
// Controles pequeños del formulario de capas: deslizador, colores e interruptor.
import { TEXT_COLORS, useProjectStore } from '@/features/project';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** Cómo mostrar el valor (por defecto, en %). */
  format?: (v: number) => string;
  onChange: (v: number) => void;
}

/** Deslizador en vivo: una sola acción de deshacer por cada arrastre. */
export function Slider({ label, value, min, max, step, format, onChange }: SliderProps) {
  const { beginEdit } = useProjectStore.getState();
  return (
    <label className="overlay-form__slider">
      <span>{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onPointerDown={beginEdit}
        onKeyDown={beginEdit}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="overlay-form__value">{format ? format(value) : `${Math.round(value * 100)}%`}</span>
    </label>
  );
}

interface ColorPickerProps {
  value: string;
  /** Elegir un color de la paleta (con deshacer). */
  onPick: (color: string) => void;
  /** Color libre mientras se arrastra en el selector del sistema (en vivo). */
  onLive: (color: string) => void;
  /** Colores de la paleta (por defecto, los de los textos). */
  colors?: string[];
}

export function ColorPicker({ value, onPick, onLive, colors = TEXT_COLORS }: ColorPickerProps) {
  const { beginEdit } = useProjectStore.getState();
  return (
    <div className="swatches">
      {colors.map((c) => (
        <button
          key={c}
          className={`swatch ${value.toLowerCase() === c ? 'is-active' : ''}`}
          style={{ background: c }}
          aria-label={`Color ${c}`}
          onClick={() => onPick(c)}
        />
      ))}
      <label
        className={`swatch swatch--custom ${colors.includes(value.toLowerCase()) ? '' : 'is-active'}`}
        title="Otro color"
      >
        <input type="color" aria-label="Otro color" value={value} onPointerDown={beginEdit} onChange={(e) => onLive(e.target.value)} />
      </label>
    </div>
  );
}

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle__track" aria-hidden />
    </label>
  );
}

/** Punto de color para los resúmenes de la lista. */
export const Dot = ({ color }: { color: string }) => <span className="color-dot" style={{ background: color }} />;
