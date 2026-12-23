// SPDX-License-Identifier: GPL-3.0-or-later
import { ASPECTS, aspectRatio, useProjectStore, type AspectId, type VideoFit } from '@/features/project';

/** Rectángulo con la forma del formato, dentro de un cuadro de `size` px. */
function Shape({ aspect, size }: { aspect: AspectId; size: number }) {
  const r = aspectRatio(aspect);
  return (
    <span className="aspect-shape" style={{ width: size, height: size }}>
      <span style={{ width: r >= 1 ? size : size * r, height: r >= 1 ? size / r : size }} />
    </span>
  );
}

/** Botón con el formato actual: abre la configuración del proyecto. */
export function AspectButton({ onClick, className = '' }: { onClick: () => void; className?: string }) {
  const aspect = useProjectStore((s) => s.aspect);
  return (
    <button className={`aspect-btn ${className}`} onClick={onClick} aria-label={`Configuración del proyecto (formato ${aspect})`} title="Configuración del proyecto">
      <Shape aspect={aspect} size={16} />
      {aspect}
    </button>
  );
}

/** Lista de formatos: al tocar uno, el lienzo cambia en vivo (se puede deshacer). */
function AspectPicker() {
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

const FITS: { id: VideoFit; label: string; hint: string }[] = [
  { id: 'contain', label: 'Ajustar', hint: 'El video se ve completo, con bandas negras si no calza con el formato.' },
  { id: 'cover', label: 'Llenar', hint: 'El video ocupa toda la pantalla; lo que sobra a los lados o arriba y abajo se recorta.' },
];

/** Cómo entra el video principal en el lienzo. */
function FitPicker() {
  const fit = useProjectStore((s) => s.fit);
  const setFit = useProjectStore((s) => s.setFit);
  return (
    <>
      <div className="segmented" role="radiogroup" aria-label="Ajuste del video">
        {FITS.map((f) => (
          <button
            key={f.id}
            role="radio"
            aria-checked={f.id === fit}
            className={f.id === fit ? 'is-active' : ''}
            onClick={() => setFit(f.id)}
          >
            {f.label}
          </button>
        ))}
      </div>
      <p className="muted project-settings__hint">{FITS.find((f) => f.id === fit)!.hint}</p>
    </>
  );
}

/** Configuración del proyecto: ajuste del video y formato. Se guarda con él y se puede deshacer. */
export function ProjectSettings() {
  return (
    <div className="project-settings">
      <h3 className="sheet__section">Ajuste del video</h3>
      <FitPicker />
      <h3 className="sheet__section">Formato</h3>
      <AspectPicker />
    </div>
  );
}
