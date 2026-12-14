// SPDX-License-Identifier: GPL-3.0-or-later
import type { ReactNode } from 'react';

/** Negritas (**…**) y código (`…`) dentro de una línea del CHANGELOG. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={i}>{part.slice(1, -1)}</code>;
    return part;
  });
}

/**
 * Novedades de la versión instalada: la sección del CHANGELOG de esta versión, incluida al
 * compilar. Solo entiende lo que usa el CHANGELOG: títulos ###, viñetas y párrafos.
 */
export function WhatsNew() {
  const changes = __APP_CHANGES__;
  if (!changes) return <p className="muted">No hay notas para esta versión.</p>;

  const blocks: ReactNode[] = [];
  let items: string[] = [];
  const flush = () => {
    if (!items.length) return;
    blocks.push(
      <ul key={blocks.length} className="whats-new__list">
        {items.map((t, i) => (
          <li key={i}>{inline(t)}</li>
        ))}
      </ul>,
    );
    items = [];
  };
  for (const raw of changes.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('- ')) {
      items.push(line.slice(2));
      continue;
    }
    if (raw.startsWith('  ') && items.length && line) {
      items[items.length - 1] += ` ${line}`; // viñeta en varias líneas
      continue;
    }
    flush();
    if (line.startsWith('### ')) blocks.push(<h4 key={blocks.length} className="whats-new__title">{line.slice(4)}</h4>);
    else if (line) blocks.push(<p key={blocks.length}>{inline(line)}</p>);
  }
  flush();
  return <div className="whats-new">{blocks}</div>;
}
