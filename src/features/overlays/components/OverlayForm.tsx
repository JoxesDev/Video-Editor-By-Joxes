// SPDX-License-Identifier: GPL-3.0-or-later
import { AlignCenter, AlignLeft, AlignRight } from 'lucide-react';
import { FONTS, type FontId } from '@/engine';
import { formatTime } from '@/shared/lib/time';
import { TEXT_COLORS, useProjectStore, type Overlay, type TextOverlay } from '@/features/project';

interface OverlayFormProps {
  overlayId: string;
  /** Enfocar el texto al abrir (al crear un texto nuevo). */
  autoFocus?: boolean;
}

/** Edición de una capa: contenido y estilo del texto, o tamaño y opacidad de una imagen. */
export function OverlayForm({ overlayId, autoFocus }: OverlayFormProps) {
  const overlay = useProjectStore((s) => s.overlays.find((o) => o.id === overlayId));
  if (!overlay) return null;
  return (
    <div className="overlay-form">
      {overlay.kind === 'text' && <TextFields overlay={overlay} autoFocus={autoFocus} />}
      <CommonFields overlay={overlay} />
    </div>
  );
}

function TextFields({ overlay, autoFocus }: { overlay: TextOverlay; autoFocus?: boolean }) {
  const { beginEdit, updateOverlayLive, updateOverlay } = useProjectStore.getState();
  const set = (patch: Partial<TextOverlay>) => updateOverlay(overlay.id, patch);

  return (
    <>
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

      <div className="overlay-form__label">Tipografía</div>
      <div className="chips">
        {(Object.keys(FONTS) as FontId[]).map((f) => (
          <button
            key={f}
            className={`chip ${overlay.font === f ? 'is-active' : ''}`}
            style={{ fontFamily: FONTS[f].css }}
            onClick={() => set({ font: f })}
          >
            {FONTS[f].label}
          </button>
        ))}
      </div>

      <div className="overlay-form__label">Color</div>
      <div className="swatches">
        {TEXT_COLORS.map((c) => (
          <button
            key={c}
            className={`swatch ${overlay.color === c ? 'is-active' : ''}`}
            style={{ background: c }}
            aria-label={`Color ${c}`}
            onClick={() => set({ color: c })}
          />
        ))}
        <label className="swatch swatch--custom" title="Otro color">
          <input
            type="color"
            value={overlay.color}
            onPointerDown={beginEdit}
            onChange={(e) => updateOverlayLive(overlay.id, { color: e.target.value })}
          />
        </label>
      </div>

      <div className="overlay-form__label">Estilo</div>
      <div className="chips">
        <button className={`chip ${overlay.bold ? 'is-active' : ''}`} onClick={() => set({ bold: !overlay.bold })}>
          <b>Negrita</b>
        </button>
        <button className={`chip ${overlay.outline ? 'is-active' : ''}`} onClick={() => set({ outline: !overlay.outline })}>
          Contorno
        </button>
        <button className={`chip ${overlay.background ? 'is-active' : ''}`} onClick={() => set({ background: !overlay.background })}>
          Fondo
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

function CommonFields({ overlay }: { overlay: Overlay }) {
  const { beginEdit, updateOverlayLive } = useProjectStore.getState();
  return (
    <>
      <label className="overlay-form__slider">
        <span>Tamaño</span>
        <input
          type="range"
          min={0.2}
          max={4}
          step={0.05}
          value={overlay.scale}
          onPointerDown={beginEdit}
          onChange={(e) => updateOverlayLive(overlay.id, { scale: Number(e.target.value) })}
        />
        <span className="overlay-form__value">{Math.round(overlay.scale * 100)}%</span>
      </label>
      <label className="overlay-form__slider">
        <span>Opacidad</span>
        <input
          type="range"
          min={0.05}
          max={1}
          step={0.05}
          value={overlay.opacity}
          onPointerDown={beginEdit}
          onChange={(e) => updateOverlayLive(overlay.id, { opacity: Number(e.target.value) })}
        />
        <span className="overlay-form__value">{Math.round(overlay.opacity * 100)}%</span>
      </label>
      <p className="muted overlay-form__time">
        Se ve desde {formatTime(overlay.start)} durante {overlay.duration.toFixed(1)} s · cambia el tiempo desde sus
        bordes en la línea de tiempo, y la posición arrastrándolo en la vista previa.
      </p>
    </>
  );
}
