// SPDX-License-Identifier: GPL-3.0-or-later
// Ventana para elegir la fuente: cada opción muestra el texto de la capa con esa letra.
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Search } from 'lucide-react';
import { FONT_CATEGORIES, FONTS, fontCss, isFontReady, loadFont, onFontLoaded, type FontCategory, type FontId } from '@/engine';

interface FontPickerProps {
  /** Texto de muestra (la primera línea de la capa). */
  sample: string;
  value: FontId;
  onPick: (font: FontId) => void;
  onClose: () => void;
}

type Filter = FontCategory | 'all';

const ALL_IDS = Object.keys(FONTS) as FontId[];

export function FontPicker({ sample, value, onPick, onClose }: FontPickerProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const text = (sample.split('\n')[0] || 'Tu texto').slice(0, 24);

  // Al cargar cada fuente se vuelve a pintar su tarjeta con la letra real.
  const [, rerender] = useState(0);
  useEffect(() => onFontLoaded(() => rerender((n) => n + 1)), []);

  // Escape cierra solo esta ventana (no el panel de atrás).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const fonts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_IDS.filter(
      (f) => (filter === 'all' || FONTS[f].category === filter) && (!q || FONTS[f].label.toLowerCase().includes(q)),
    );
  }, [filter, query]);

  return createPortal(
    <div className="font-picker-backdrop" onClick={onClose}>
      <section className="font-picker" role="dialog" aria-label="Elegir fuente" onClick={(e) => e.stopPropagation()}>
        <header className="font-picker__header">
          <h2 className="font-picker__title">Fuentes</h2>
          <label className="font-picker__search">
            <Search size={16} />
            <input
              type="search"
              placeholder="Buscar"
              aria-label="Buscar fuente"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <button className="btn btn--primary font-picker__done" onClick={onClose}>
            <Check size={18} /> Listo
          </button>
        </header>
        <div className="font-picker__tabs">
          {[{ id: 'all' as Filter, label: 'Todas' }, ...FONT_CATEGORIES].map((c) => (
            <button key={c.id} className={`chip ${filter === c.id ? 'is-active' : ''}`} onClick={() => setFilter(c.id)}>
              {c.label}
            </button>
          ))}
        </div>
        <div className="font-picker__grid">
          {fonts.map((f) => (
            <FontCard key={f} id={f} text={text} active={value === f} onPick={() => onPick(f)} />
          ))}
          {fonts.length === 0 && <p className="muted">No hay fuentes con ese nombre.</p>}
        </div>
        <p className="muted font-picker__note">Fuentes libres de Google Fonts (licencias OFL y Apache). Se descargan al verlas.</p>
      </section>
    </div>,
    document.body,
  );
}

/** Tarjeta de una fuente: la descarga solo cuando aparece en pantalla. */
function FontCard({ id, text, active, onPick }: { id: FontId; text: string; active: boolean; onPick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || isFontReady(id)) return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        void loadFont(id);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [id]);

  return (
    <button ref={ref} className={`font-card ${active ? 'is-active' : ''}`} onClick={onPick} aria-pressed={active}>
      <span className="font-card__sample" style={{ fontFamily: fontCss(id) }}>
        {text}
      </span>
      <span className="font-card__name">{FONTS[id].label}</span>
    </button>
  );
}
