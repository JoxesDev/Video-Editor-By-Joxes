// SPDX-License-Identifier: GPL-3.0-or-later
import type { ReactNode } from 'react';

interface DesktopLayoutProps {
  topbar: ReactNode;
  left: ReactNode; // medios
  center: ReactNode; // vista previa
  right: ReactNode; // propiedades
  timeline: ReactNode;
}

/**
 * Template de escritorio:
 *
 *   ┌────────────────────────────────────────┐
 *   │                 topbar                 │
 *   ├─────────┬────────────────────┬─────────┤
 *   │  left   │       center       │  right  │
 *   ├─────────┴────────────────────┴─────────┤
 *   │                timeline                │
 *   └────────────────────────────────────────┘
 */
export function DesktopLayout({ topbar, left, center, right, timeline }: DesktopLayoutProps) {
  return (
    <div className="desk">
      <header className="desk__topbar">{topbar}</header>
      <aside className="desk__left">{left}</aside>
      <main className="desk__center">{center}</main>
      <aside className="desk__right">{right}</aside>
      <footer className="desk__timeline">{timeline}</footer>
    </div>
  );
}
