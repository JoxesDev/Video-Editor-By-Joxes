// SPDX-License-Identifier: GPL-3.0-or-later
// Fondos ya hechos: colores, degradados y diseños listos para usar.
import { useState } from 'react';
import { Film, Layers, Plus } from 'lucide-react';
import { BACKGROUNDS, BACKGROUND_CATEGORIES, backgroundThumbnail, type BackgroundCategory } from '../lib/backgrounds';
import { addBackground } from '../hooks/addBackground';

interface BackgroundLibraryProps {
  onAdded?: () => void;
  /** Destino fijo (el celular tiene un acceso para cada uno). Sin él, se elige con un selector. */
  target?: 'main' | 'overlay';
}

export function BackgroundLibrary({ onAdded, target }: BackgroundLibraryProps) {
  const [category, setCategory] = useState<BackgroundCategory>('gradients');
  // A dónde va el fondo: al video principal o encima, como capa.
  const [chosenOverlay, setAsOverlay] = useState(false);
  const asOverlay = target ? target === 'overlay' : chosenOverlay;
  const list = BACKGROUNDS.filter((b) => b.category === category);

  return (
    <div className="bg-library">
      {!target && <div className="bg-library__target" role="radiogroup" aria-label="Agregar en">
        <span className="muted">Agregar en</span>
        <button role="radio" aria-checked={!asOverlay} className={`chip ${asOverlay ? '' : 'is-active'}`} onClick={() => setAsOverlay(false)}>
          <Film size={16} /> Video principal
        </button>
        <button role="radio" aria-checked={asOverlay} className={`chip ${asOverlay ? 'is-active' : ''}`} onClick={() => setAsOverlay(true)}>
          <Layers size={16} /> Capa
        </button>
      </div>}
      <div className="chips chips--scroll" role="tablist" aria-label="Tipo de fondo">
        {BACKGROUND_CATEGORIES.map((c) => (
          <button
            key={c.id}
            role="tab"
            aria-selected={category === c.id}
            className={`chip ${category === c.id ? 'is-active' : ''}`}
            onClick={() => setCategory(c.id)}
          >
            {c.label}
          </button>
        ))}
      </div>
      <div className="bg-grid">
        {list.map((bg) => (
          <button
            key={bg.id}
            className="bg-card"
            title={`Agregar el fondo ${bg.label} ${asOverlay ? 'como capa' : 'al video principal'}`}
            onClick={() => {
              void addBackground(bg, asOverlay).then(onAdded);
            }}
          >
            <span className="bg-card__media">
              <img src={backgroundThumbnail(bg)} alt="" draggable={false} />
              <Plus className="bg-card__add" size={16} aria-hidden="true" />
            </span>
            <span className="bg-card__name">{bg.label}</span>
          </button>
        ))}
      </div>
      <p className="muted bg-library__hint">
        {asOverlay
          ? 'Se agrega en el cursor, encima del video principal, y llena la pantalla.'
          : 'Se agrega al final del video principal, como un clip más. Ponle texto o capas encima.'}
      </p>
    </div>
  );
}
