// SPDX-License-Identifier: GPL-3.0-or-later

/** 1536000 → "1,5 MB" */
export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toLocaleString('es', { maximumFractionDigits: 1 })} MB`;
  return `${(bytes / 1024 ** 3).toLocaleString('es', { maximumFractionDigits: 1 })} GB`;
}

/** 75 → "1:15" */
export function formatDuration(seconds: number): string {
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** "hace 5 min", "ayer", "12 dic." */
export function formatWhen(time: number, now = Date.now()): string {
  const diff = Math.max(0, now - time) / 1000;
  if (diff < 60) return 'hace un momento';
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
  const date = new Date(time);
  const today = new Date(now);
  if (date.toDateString() === today.toDateString()) {
    return `hoy, ${date.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}`;
  }
  const yesterday = new Date(now - 86_400_000);
  if (date.toDateString() === yesterday.toDateString()) return 'ayer';
  return date.toLocaleDateString('es', { day: 'numeric', month: 'short' });
}
