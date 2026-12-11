// SPDX-License-Identifier: GPL-3.0-or-later
import type { ReactNode } from 'react';

export interface RadialItem {
  label: string;
  icon: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  soon?: boolean; // función que todavía no existe: se ve atenuada
}

interface RadialMenuProps {
  top: RadialItem;
  right: RadialItem;
  bottom: RadialItem;
  left: RadialItem;
  center: RadialItem;
}

/** Menú circular: cuatro acciones alrededor y una principal al centro. */
export function RadialMenu({ top, right, bottom, left, center }: RadialMenuProps) {
  return (
    <nav className="radial" aria-label="Agregar">
      {(
        [
          ['top', top],
          ['right', right],
          ['bottom', bottom],
          ['left', left],
        ] as const
      ).map(([pos, item]) => (
        <button
          key={pos}
          className={`radial__item radial__item--${pos} ${item.soon ? 'is-soon' : ''}`}
          title={item.soon ? `${item.label} (próximamente)` : item.label}
          disabled={item.disabled}
          onClick={item.onClick}
        >
          <span className="radial__icon">{item.icon}</span>
          <span className="radial__label">{item.label}</span>
        </button>
      ))}
      <button
        className="radial__center"
        aria-label={center.label}
        title={center.label}
        disabled={center.disabled}
        onClick={center.onClick}
      >
        {center.icon}
      </button>
    </nav>
  );
}
