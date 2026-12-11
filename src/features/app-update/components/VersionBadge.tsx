// SPDX-License-Identifier: GPL-3.0-or-later
import { Button, ChannelBadge } from '@/shared/ui';
import { currentBuild, formatBuild } from '@/shared/lib/version';
import { useUpdateStore } from '../store';

const labels = {
  idle: '',
  checking: 'Buscando…',
  'up-to-date': 'Estás en la última versión',
  error: 'No se pudo revisar',
} as const;

/** Versión actual y botón para buscar actualizaciones (va en Ajustes). */
export function VersionBadge() {
  const status = useUpdateStore((s) => s.status);
  const latest = useUpdateStore((s) => s.latest);
  const check = useUpdateStore((s) => s.check);

  return (
    <div className="version-info">
      <div>
        <div className="version-info__version">
          {formatBuild(currentBuild)} <ChannelBadge />
        </div>
        <div className="muted version-info__date">
          Compilado el {new Date(currentBuild.builtAt).toLocaleString()}
        </div>
        <div className="version-info__status">
          {latest ? `Hay una versión nueva: v${latest.version}` : labels[status]}
        </div>
      </div>
      {latest ? (
        <Button variant="primary" onClick={() => window.location.reload()}>
          Actualizar
        </Button>
      ) : (
        <Button onClick={() => void check()} disabled={status === 'checking'}>
          Buscar actualizaciones
        </Button>
      )}
    </div>
  );
}
