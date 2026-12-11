// SPDX-License-Identifier: GPL-3.0-or-later
import { currentBuild, formatBuild } from '@/shared/lib/version';
import { useUpdateStore } from '../store';

const labels = {
  idle: 'Buscar actualizaciones',
  checking: 'Buscando…',
  'up-to-date': 'Estás en la última versión',
  error: 'No se pudo revisar',
} as const;

/** Muestra la versión actual; al tocarla busca actualizaciones. */
export function VersionBadge() {
  const status = useUpdateStore((s) => s.status);
  const hasUpdate = useUpdateStore((s) => s.latest !== null);
  const check = useUpdateStore((s) => s.check);

  return (
    <button
      className="version-badge"
      title={`Compilado: ${new Date(currentBuild.builtAt).toLocaleString()}`}
      onClick={() => void check()}
    >
      <span>{formatBuild(currentBuild)}</span>
      <span className="version-badge__status">
        {hasUpdate ? 'Hay una versión nueva' : labels[status]}
      </span>
    </button>
  );
}
