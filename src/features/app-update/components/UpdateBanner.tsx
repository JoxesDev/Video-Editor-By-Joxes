// SPDX-License-Identifier: GPL-3.0-or-later
import { Button } from '@/shared/ui';
import { useUpdateStore } from '../store';
import { useUpdateChecker } from '../hooks/useUpdateChecker';

/** Aviso flotante cuando hay una versión más nueva publicada. */
export function UpdateBanner() {
  useUpdateChecker();
  const latest = useUpdateStore((s) => s.latest);
  const dismissedCommit = useUpdateStore((s) => s.dismissedCommit);
  const dismiss = useUpdateStore((s) => s.dismiss);

  if (!latest || latest.commit === dismissedCommit) return null;

  return (
    <div className="update-banner" role="status">
      <span>
        Nueva versión disponible: <strong>v{latest.version}</strong>
      </span>
      <Button onClick={dismiss}>Ahora no</Button>
      <Button variant="primary" onClick={() => window.location.reload()}>
        Actualizar
      </Button>
    </div>
  );
}
