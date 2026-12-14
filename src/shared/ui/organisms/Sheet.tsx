// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { IconButton } from '../atoms/IconButton';

interface SheetProps {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /**
   * Edición en vivo (funciones de un texto o clip): sin oscurecer el fondo y más angosta, para
   * ver el video completo mientras se ajusta.
   */
  live?: boolean;
}

/** Panel que entra desde la derecha sobre el editor (biblioteca, ajustes…). */
export function Sheet({ title, open, onClose, children, live = false }: SheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className={`sheet-backdrop${live ? ' sheet-backdrop--live' : ''}`} onClick={onClose}>
      <section
        className={`sheet${live ? ' sheet--live' : ''}`}
        role="dialog"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sheet__header">
          <h2 className="sheet__title">{title}</h2>
          <IconButton label="Cerrar" icon={<X size={20} />} onClick={onClose} />
        </header>
        <div className="sheet__body">{children}</div>
      </section>
    </div>
  );
}
