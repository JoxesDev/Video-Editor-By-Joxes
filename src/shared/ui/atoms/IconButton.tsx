// SPDX-License-Identifier: GPL-3.0-or-later
import type { ButtonHTMLAttributes, ReactNode } from 'react';

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string; // texto accesible (y tooltip)
  icon: ReactNode;
  variant?: 'ghost' | 'round' | 'solid';
  size?: 'md' | 'lg';
}

/** Botón de solo ícono. `round` = círculo con fondo (como reproducir/exportar). */
export function IconButton({
  label,
  icon,
  variant = 'ghost',
  size = 'md',
  className = '',
  ...props
}: IconButtonProps) {
  return (
    <button
      className={`icon-btn icon-btn--${variant} icon-btn--${size} ${className}`}
      aria-label={label}
      title={label}
      {...props}
    >
      {icon}
    </button>
  );
}
