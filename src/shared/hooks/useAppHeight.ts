// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect } from 'react';

/** Lo máximo que iOS recorta por error: la barra de estado (59-62 px, 82 en los plegables). */
const MAX_MISSING = 100;

/** App instalada en iPhone/iPad (`navigator.standalone` solo existe en iOS). */
const isIosApp = () => (navigator as Navigator & { standalone?: boolean }).standalone === true;

/**
 * Alto que debería tener la ventana. La app instalada en iOS a veces abre (o vuelve de segundo
 * plano) con una ventana más corta que la pantalla, justo por el alto de la barra de estado, y
 * deja una franja vacía abajo (WebKit 336512 y 313800). Solo se corrige si la ventana ocupa todo
 * el ancho y falta poco: en pantalla dividida del iPad el alto menor es correcto.
 */
function expectedHeight(): number {
  const { innerWidth, innerHeight } = window;
  if (!isIosApp()) return innerHeight;
  // En iOS `screen` no gira con el teléfono: siempre informa las medidas en vertical.
  const long = Math.max(screen.width, screen.height);
  const short = Math.min(screen.width, screen.height);
  const [width, height] = innerWidth > innerHeight ? [long, short] : [short, long];
  const missing = height - innerHeight;
  return innerWidth === width && missing > 0 && missing <= MAX_MISSING ? height : innerHeight;
}

/**
 * Mide la ventana y la guarda en dos variables CSS:
 * - --app-height: alto visible real, el que usa la interfaz. En iPhone 100vh/100dvh y los
 *   elementos fijos a veces no coinciden con él en horizontal, sobre todo después de girar.
 * - --doc-height: alto del documento. iOS deja corta la ventana mientras el documento no sea más
 *   alto que ella; con el alto de la pantalla completa la agranda y avisa con `resize`. La
 *   interfaz no usa este alto: si iOS no agranda la ventana, los controles de abajo no se cortan.
 */
export function useAppHeight() {
  useEffect(() => {
    const root = document.documentElement;
    const update = () => {
      const height = Math.max(window.innerHeight, window.visualViewport?.height ?? 0);
      root.style.setProperty('--app-height', `${Math.round(height)}px`);
      root.style.setProperty('--doc-height', `${Math.round(expectedHeight())}px`);
    };
    // Si la ventana sigue corta, cambia el alto del documento para que iOS la vuelva a calcular.
    const recover = () => {
      if (expectedHeight() > window.innerHeight) {
        root.style.setProperty('--doc-height', `${window.innerHeight}px`);
        void root.offsetHeight;
      }
      update();
    };
    // iOS informa el tamaño nuevo un momento después de girar o de volver a la app.
    let timers: number[] = [];
    const updateLater = () => {
      timers.forEach(clearTimeout);
      update();
      timers = [window.setTimeout(update, 150), window.setTimeout(recover, 500)];
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') updateLater();
    };

    updateLater();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', updateLater);
    window.addEventListener('pageshow', updateLater);
    document.addEventListener('visibilitychange', onVisible);
    window.visualViewport?.addEventListener('resize', update);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', updateLater);
      window.removeEventListener('pageshow', updateLater);
      document.removeEventListener('visibilitychange', onVisible);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, []);
}
