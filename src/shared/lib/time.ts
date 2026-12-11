// SPDX-License-Identifier: GPL-3.0-or-later

/** 75.4 → "01:15.4" */
export function formatTime(seconds: number): string {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return `${String(m).padStart(2, '0')}:${rest.toFixed(1).padStart(4, '0')}`;
}

export function createId(): string {
  return crypto.randomUUID();
}
