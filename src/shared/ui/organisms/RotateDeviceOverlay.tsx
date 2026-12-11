// SPDX-License-Identifier: GPL-3.0-or-later
import { Button } from '../atoms/Button';

interface RotateDeviceOverlayProps {
  canFullscreen: boolean;
  onFullscreen: () => void;
}

/** Cubre la app cuando el celular está en vertical y pide girarlo. */
export function RotateDeviceOverlay({ canFullscreen, onFullscreen }: RotateDeviceOverlayProps) {
  return (
    <div className="rotate-overlay" role="dialog" aria-label="Gira tu teléfono">
      <div className="rotate-overlay__phone" aria-hidden="true" />
      <p className="rotate-overlay__title">Gira tu teléfono</p>
      <p className="rotate-overlay__text">El editor funciona en horizontal.</p>
      {canFullscreen && (
        <Button variant="primary" onClick={onFullscreen}>
          Pantalla completa en horizontal
        </Button>
      )}
    </div>
  );
}
