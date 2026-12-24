// SPDX-License-Identifier: GPL-3.0-or-later
import { AlertTriangle, Check, Loader2 } from 'lucide-react';
import { useProjectsStore } from '../session';

/** Estado del guardado: "Guardado", "Guardando…", "Guardando videos… 40 %" o error. */
export function SaveStatus({ compact = false }: { compact?: boolean }) {
  const state = useProjectsStore((s) => s.saveState);
  const copying = useProjectsStore((s) => s.copying);

  let icon = <Check size={14} />;
  let text = 'Guardado';
  if (copying.count > 0) {
    icon = <Loader2 size={14} className="spin" />;
    text = `Guardando ${copying.count > 1 ? `${copying.count} archivos` : 'archivo'}… ${Math.round(copying.progress * 100)} %`;
  } else if (state === 'pending' || state === 'saving') {
    icon = <Loader2 size={14} className="spin" />;
    text = 'Guardando…';
  } else if (state === 'error') {
    icon = <AlertTriangle size={14} />;
    text = 'No se pudo guardar';
  }
  return (
    <span className={`save-status save-status--${state}${compact ? ' save-status--compact' : ''}`} title={text} role="status">
      {icon}
      {!compact && <span>{text}</span>}
    </span>
  );
}
