// SPDX-License-Identifier: GPL-3.0-or-later
import { memo, useRef } from 'react';
import { formatRulerTime } from '@/shared/lib/time';

const STEPS = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
const MIN_LABEL_PX = 72;
const MIN_DOT_PX = 14;

interface TimeRulerProps {
  duration: number;
  pxPerSecond: number;
  onSeek: (clientX: number) => void;
  /** Escritorio: arrastrar sobre la regla mueve el cursor (en el celular se desliza la pista). */
  scrubbable?: boolean;
}

/** Regla con números y puntos intermedios. Tocarla lleva el cursor a ese punto. */
/** memo: no se vuelve a armar en cada cuadro de la reproducción (solo cambia el cursor). */
export const TimeRuler = memo(function TimeRuler({ duration, pxPerSecond, onSeek, scrubbable = false }: TimeRulerProps) {
  const scrubbing = useRef(false);
  const step = STEPS.find((s) => s * pxPerSecond >= MIN_LABEL_PX) ?? 1200;
  const parts = [5, 4, 2].find((n) => (step / n) * pxPerSecond >= MIN_DOT_PX) ?? 1;
  const sub = step / parts;
  const count = Math.ceil(Math.max(duration, 1) / sub) + 1;

  const scrubProps = scrubbable
    ? {
        onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
          e.stopPropagation(); // no iniciar un deslizamiento de la pista
          e.currentTarget.setPointerCapture(e.pointerId);
          scrubbing.current = true;
          onSeek(e.clientX);
        },
        onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => scrubbing.current && onSeek(e.clientX),
        onPointerUp: () => (scrubbing.current = false),
        onPointerCancel: () => (scrubbing.current = false),
      }
    : { onClick: (e: React.MouseEvent<HTMLDivElement>) => onSeek(e.clientX) };

  return (
    <div className={`time-ruler ${scrubbable ? 'time-ruler--scrub' : ''}`} {...scrubProps}>
      {Array.from({ length: count }, (_, i) => {
        const t = i * sub;
        const isLabel = i % parts === 0;
        return isLabel ? (
          <span key={i} className="time-ruler__label" style={{ left: t * pxPerSecond }}>
            {step >= 1 && Number.isInteger(t) && t < 60 ? t : formatRulerTime(t)}
          </span>
        ) : (
          <span key={i} className="time-ruler__dot" style={{ left: t * pxPerSecond }} />
        );
      })}
    </div>
  );
});
