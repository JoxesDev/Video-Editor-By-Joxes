// SPDX-License-Identifier: GPL-3.0-or-later

/** 75.4 → "01:15.4" */
export function formatTime(seconds: number): string {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return `${String(m).padStart(2, '0')}:${rest.toFixed(1).padStart(4, '0')}`;
}

/** Etiquetas de la regla: 75 → "1:15", 2.5 → "0:02.5" */
export function formatRulerTime(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  const whole = Math.abs(s - Math.round(s)) < 1e-6;
  const sec = whole ? String(Math.round(s)).padStart(2, '0') : s.toFixed(1).padStart(4, '0');
  return `${m}:${sec}`;
}

export function createId(): string {
  return crypto.randomUUID();
}
