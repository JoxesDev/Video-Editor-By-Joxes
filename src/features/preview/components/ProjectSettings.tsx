// SPDX-License-Identifier: GPL-3.0-or-later
import { ASPECTS, aspectRatio, canvasSize, useProjectStore, type AspectId, type VideoFit } from '@/features/project';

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

/** Tarjetas de formatos: al tocar una, el lienzo cambia en vivo (se puede deshacer). */
function AspectPicker() {
  const aspect = useProjectStore((s) => s.aspect);
  const setAspect = useProjectStore((s) => s.setAspect);
  const current = ASPECTS.find((a) => a.id === aspect)!;
  const { width, height } = canvasSize(aspect, 1080);
  return (
    <>
      <div className="aspect-grid" role="radiogroup" aria-label="Formato">
        {ASPECTS.map((a) => (
          <button
            key={a.id}
            role="radio"
            aria-checked={a.id === aspect}
            aria-label={`${a.id} ${a.label}, ${a.use}`}
            className={`setting-card aspect-card ${a.id === aspect ? 'is-active' : ''}`}
            onClick={() => setAspect(a.id)}
          >
            <Shape aspect={a.id} size={26} />
            <strong>{a.id}</strong>
            <span className="muted">{a.short}</span>
          </button>
        ))}
      </div>
      <p className="muted project-settings__hint">
        {current.label} · {current.use} · <span className="nowrap">hasta {width} × {height}</span>
      </p>
    </>
  );
}

const FITS: { id: VideoFit; label: string; hint: string }[] = [
  { id: 'contain', label: 'Ajustar', hint: 'Se ve el video completo, con bandas negras.' },
  { id: 'cover', label: 'Llenar', hint: 'Ocupa toda la pantalla; se recorta lo que sobra.' },
];

/** Espacio máximo del lienzo en miniatura de las tarjetas de ajuste, en px. */
const FIT_PREVIEW = { width: 76, height: 44 };

/** Cómo entra el video principal en el lienzo, mostrado con el primer clip del proyecto. */
function FitPicker() {
  const fit = useProjectStore((s) => s.fit);
  const setFit = useProjectStore((s) => s.setFit);
  const canvas = aspectRatio(useProjectStore((s) => s.aspect));
  const media = useProjectStore((s) => s.media.find((m) => m.id === s.clips[0]?.mediaId));
  // Sin video todavía: un ejemplo de la orientación contraria, para que se note la diferencia.
  const video = media?.info?.height ? media.info.width / media.info.height : canvas >= 1 ? 9 / 16 : 16 / 9;
  const matches = Math.abs(video / canvas - 1) < 0.02;
  const width = Math.min(FIT_PREVIEW.width, FIT_PREVIEW.height * canvas);
  return (
    <>
      <div className="fit-grid" role="radiogroup" aria-label="Ajuste del video">
        {FITS.map((f) => (
          <button
            key={f.id}
            role="radio"
            aria-checked={f.id === fit}
            className={`setting-card fit-card ${f.id === fit ? 'is-active' : ''}`}
            onClick={() => setFit(f.id)}
          >
            <span className="fit-card__stage" style={{ height: FIT_PREVIEW.height }}>
              <span className="fit-card__canvas" style={{ width, height: width / canvas }}>
                <span
                  className="fit-card__video"
                  style={
                    f.id === 'cover'
                      ? { width: '100%', height: '100%' }
                      : { width: `${Math.min(1, video / canvas) * 100}%`, height: `${Math.min(1, canvas / video) * 100}%` }
                  }
                >
                  {media?.thumbnail && <img src={media.thumbnail} alt="" />}
                </span>
              </span>
            </span>
            <strong>{f.label}</strong>
          </button>
        ))}
      </div>
      <p className="muted project-settings__hint">
        {matches ? 'Tu video ya calza con este formato: se ve igual de las dos formas.' : FITS.find((f) => f.id === fit)!.hint}
      </p>
    </>
  );
}

/** Configuración del proyecto: formato y ajuste del video. Se guarda con él y se puede deshacer. */
export function ProjectSettings() {
  return (
    <div className="project-settings">
      <h3 className="sheet__section">Formato</h3>
      <AspectPicker />
      <h3 className="sheet__section">Ajuste del video</h3>
      <FitPicker />
    </div>
  );
}
