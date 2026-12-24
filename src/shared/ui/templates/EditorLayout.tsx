// SPDX-License-Identifier: GPL-3.0-or-later
import type { ReactNode } from 'react';

interface EditorLayoutProps {
  rail: ReactNode; // columna de íconos a la izquierda
  preview: ReactNode; // vista previa al centro
  panel: ReactNode; // panel de acciones a la derecha
  timeline: ReactNode; // línea de tiempo abajo
}

/**
 * Template del editor (pensado para celular en horizontal):
 *
 *   ┌──────┬────────────────────┬──────────┐
 *   │ rail │      preview       │  panel   │
 *   ├──────┴────────────────────┴──────────┤
 *   │               timeline               │
 *   └──────────────────────────────────────┘
 *
 * En pantallas bajas (celular) el panel ocupa todo el alto y la línea de tiempo queda a su izquierda.
 */
export function EditorLayout({ rail, preview, panel, timeline }: EditorLayoutProps) {
  return (
    <div className="editor-layout">
      <aside className="editor-layout__rail">{rail}</aside>
      <main className="editor-layout__preview">{preview}</main>
      <aside className="editor-layout__panel">{panel}</aside>
      <footer className="editor-layout__timeline">{timeline}</footer>
    </div>
  );
}
