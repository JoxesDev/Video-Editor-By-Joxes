// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useRef } from 'react';
import { WAVEFORM_RATE } from '@/engine';

interface WaveformProps {
  peaks: Float32Array;
  from: number; // segundos dentro del archivo
  to: number;
  width: number; // px
  height: number; // px
  volume: number;
}

const MAX_CANVAS = 4096;

/** Dibuja la forma de onda de [from, to) del archivo, escalada por el volumen del clip. */
export function Waveform({ peaks, from, to, width, height, volume }: WaveformProps) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.min(MAX_CANVAS, Math.round(width * dpr)));
    const h = Math.max(1, Math.round(height * dpr));
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    // Se normaliza al pico más alto del archivo para que el audio bajo también se vea.
    let max = 0.0001;
    for (const p of peaks) if (p > max) max = p;
    const gain = Math.min(volume, 2) / max;

    ctx.fillStyle = volume === 0 ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.75)';
    const bar = Math.max(1, Math.round(2 * dpr));
    const step = bar + Math.max(1, Math.round(dpr));
    const span = (to - from) * WAVEFORM_RATE;
    for (let x = 0; x < w; x += step) {
      const a = Math.floor(from * WAVEFORM_RATE + (x / w) * span);
      const b = Math.max(a + 1, Math.floor(from * WAVEFORM_RATE + ((x + step) / w) * span));
      let peak = 0;
      for (let i = a; i < b && i < peaks.length; i++) peak = Math.max(peak, peaks[i]);
      const barH = Math.max(1, Math.min(1, peak * gain * 0.5) * h); // 100 % llena media altura
      ctx.fillRect(x, (h - barH) / 2, bar, barH);
    }
  }, [peaks, from, to, width, height, volume]);

  return <canvas ref={ref} className="waveform" style={{ width, height }} />;
}
