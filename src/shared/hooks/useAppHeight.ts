// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect } from 'react';

/**
 * Guarda el alto visible real en la variable CSS --app-height.
 * En iPhone (Safari y app instalada) 100vh/100dvh y los elementos fijos a veces quedan
 * más cortos que la pantalla en horizontal, sobre todo después de girar el teléfono.
 */
export function useAppHeight() {
  useEffect(() => {
    const root = document.documentElement;
    const update = () => {
      const height = Math.max(window.innerHeight, window.visualViewport?.height ?? 0);
      root.style.setProperty('--app-height', `${Math.round(height)}px`);
    };
    // iOS informa el tamaño nuevo un momento después de girar.
    const updateLater = () => {
      update();
      window.setTimeout(update, 150);
      window.setTimeout(update, 500);
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', updateLater);
    window.visualViewport?.addEventListener('resize', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', updateLater);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, []);
}
