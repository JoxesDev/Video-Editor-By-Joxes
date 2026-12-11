// SPDX-License-Identifier: GPL-3.0-or-later
import { useCallback, useSyncExternalStore } from 'react';

// screen.orientation.lock existe en Android pero no está en todos los tipos de TypeScript.
type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape') => Promise<void>;
};

function subscribe(callback: () => void) {
  document.addEventListener('fullscreenchange', callback);
  return () => document.removeEventListener('fullscreenchange', callback);
}

/** El iPhone no permite pantalla completa en páginas web; ahí se usa "Agregar a inicio". */
export const fullscreenSupported = typeof document !== 'undefined' && !!document.fullscreenEnabled;

/**
 * Pantalla completa + bloqueo en horizontal (Android/Chrome).
 * El bloqueo de orientación solo funciona estando en pantalla completa.
 */
export function useFullscreen() {
  const isFullscreen = useSyncExternalStore(
    subscribe,
    () => !!document.fullscreenElement,
    () => false,
  );

  const toggle = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await (screen.orientation as LockableOrientation).lock?.('landscape');
    } catch {
      // El navegador no lo permite (por ejemplo, en escritorio el bloqueo falla): se ignora.
    }
  }, []);

  return { isFullscreen, toggle, supported: fullscreenSupported };
}
