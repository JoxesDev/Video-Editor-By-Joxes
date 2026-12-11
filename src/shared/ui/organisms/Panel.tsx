// SPDX-License-Identifier: GPL-3.0-or-later
import type { ReactNode } from 'react';

interface PanelProps {
  title: string;
  children: ReactNode;
}

export function Panel({ title, children }: PanelProps) {
  return (
    <section className="panel">
      <header className="panel__header">{title}</header>
      <div className="panel__body">{children}</div>
    </section>
  );
}
