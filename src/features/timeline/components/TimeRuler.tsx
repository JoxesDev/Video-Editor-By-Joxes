// SPDX-License-Identifier: GPL-3.0-or-later
import { useRef } from 'react';
import { formatRulerTime } from '@/shared/lib/time';

const STEPS = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
const MIN_TICK_PX = 56;

interface TimeRulerProps {
  duration: number;
  pxPerSecond: number;
  /** Se llama al tocar o arrastrar sobre la regla (para mover el cursor). */
  onScrub: (clientX: number) => void;
}

export function TimeRuler({ duration, pxPerSecond, onScrub }: TimeRulerProps) {
  const scrubbing = useRef(false);
  const step = STEPS.find((s) => s * pxPerSecond >= MIN_TICK_PX) ?? 1200;
  const count = Math.ceil((Math.max(duration, 10) + step * 4) / step);

  return (
    <div
      className="time-ruler"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        scrubbing.current = true;
        onScrub(e.clientX);
      }}
      onPointerMove={(e) => scrubbing.current && onScrub(e.clientX)}
      onPointerUp={() => (scrubbing.current = false)}
      onPointerCancel={() => (scrubbing.current = false)}
    >
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="time-ruler__tick" style={{ left: i * step * pxPerSecond }}>
          {formatRulerTime(i * step)}
        </span>
      ))}
    </div>
  );
}
