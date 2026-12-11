// SPDX-License-Identifier: GPL-3.0-or-later
import type { ReactNode } from 'react';

interface EditorLayoutProps {
  sidebar: ReactNode;
  preview: ReactNode;
  timeline: ReactNode;
}

/** Template: define las zonas del editor sin saber qué features van en cada una. */
export function EditorLayout({ sidebar, preview, timeline }: EditorLayoutProps) {
  return (
    <div className="editor-layout">
      <aside className="editor-layout__sidebar">{sidebar}</aside>
      <main className="editor-layout__preview">{preview}</main>
      <footer className="editor-layout__timeline">{timeline}</footer>
    </div>
  );
}
