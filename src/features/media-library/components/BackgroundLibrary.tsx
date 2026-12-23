// SPDX-License-Identifier: GPL-3.0-or-later
// Fondos ya hechos: colores, degradados y diseños listos para usar.
import { useState } from 'react';
import { Plus } from 'lucide-react';
import { BACKGROUNDS, BACKGROUND_CATEGORIES, backgroundThumbnail, type BackgroundCategory } from '../lib/backgrounds';
import { addBackground } from '../hooks/addBackground';

export function BackgroundLibrary({ onAdded }: { onAdded?: () => void }) {
  const [category, setCategory] = useState<BackgroundCategory>('gradients');
  const list = BACKGROUNDS.filter((b) => b.category === category);

  return (
    <div className="bg-library">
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
            title={`Agregar el fondo ${bg.label} en el cursor`}
            onClick={() => {
              void addBackground(bg).then(onAdded);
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
      <p className="muted bg-library__hint">Se agrega en el cursor como capa que llena la pantalla. Ponle texto encima.</p>
    </div>
  );
}
