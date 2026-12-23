// SPDX-License-Identifier: GPL-3.0-or-later
import { ASPECTS, aspectRatio, useProjectStore, type AspectId } from '@/features/project';

/** Rectángulo con la forma del formato, dentro de un cuadro de `size` px. */
function Shape({ aspect, size }: { aspect: AspectId; size: number }) {
  const r = aspectRatio(aspect);
  return (
    <span className="aspect-shape" style={{ width: size, height: size }}>
      <span style={{ width: r >= 1 ? size : size * r, height: r >= 1 ? size / r : size }} />
    </span>
  );
}

/** Botón con el formato actual del proyecto: abre la lista de formatos. */
export function AspectButton({ onClick, className = '' }: { onClick: () => void; className?: string }) {
  const aspect = useProjectStore((s) => s.aspect);
  return (
    <button className={`aspect-btn ${className}`} onClick={onClick} aria-label={`Formato: ${aspect}`} title="Formato (relación de aspecto)">
      <Shape aspect={aspect} size={16} />
      {aspect}
    </button>
  );
}

/** Lista de formatos: al tocar uno, el lienzo cambia en vivo (se puede deshacer). */
export function AspectPicker() {
  const aspect = useProjectStore((s) => s.aspect);
  const setAspect = useProjectStore((s) => s.setAspect);
  return (
    <div className="aspect-list" role="radiogroup" aria-label="Formato">
      {ASPECTS.map((a) => (
        <button
          key={a.id}
          role="radio"
          aria-checked={a.id === aspect}
          className={`aspect-option ${a.id === aspect ? 'is-active' : ''}`}
          onClick={() => setAspect(a.id)}
        >
          <Shape aspect={a.id} size={28} />
          <span className="aspect-option__text">
            <strong>
              {a.id} · {a.label}
            </strong>
            <span className="muted">{a.use}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
