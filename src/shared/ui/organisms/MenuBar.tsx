// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useRef, useState } from 'react';

export interface MenuItem {
  label: string;
  shortcut?: string;
  onSelect: () => void;
  disabled?: boolean;
  separatorBefore?: boolean;
}

export interface MenuDef {
  label: string;
  items: MenuItem[];
}

/** Barra de menús de escritorio (Archivo, Editar…). Se abre con clic y se cierra al elegir o al hacer clic afuera. */
export function MenuBar({ menus }: { menus: MenuDef[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open === null) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(null);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(null);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="menubar" ref={ref} role="menubar">
      {menus.map((menu, i) => (
        <div key={menu.label} className="menubar__menu">
          <button
            className={`menubar__trigger ${open === i ? 'is-open' : ''}`}
            onClick={() => setOpen(open === i ? null : i)}
            // Con un menú abierto, pasar el mouse por otro lo abre (como en las apps de escritorio).
            onPointerEnter={() => open !== null && setOpen(i)}
          >
            {menu.label}
          </button>
          {open === i && (
            <div className="menubar__dropdown" role="menu">
              {menu.items.map((item) => (
                <div key={item.label}>
                  {item.separatorBefore && <hr className="menubar__sep" />}
                  <button
                    className="menubar__item"
                    role="menuitem"
                    disabled={item.disabled}
                    onClick={() => {
                      setOpen(null);
                      item.onSelect();
                    }}
                  >
                    <span>{item.label}</span>
                    {item.shortcut && <kbd>{item.shortcut}</kbd>}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
