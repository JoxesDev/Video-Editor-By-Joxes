// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect } from 'react';

/**
 * Marca en <html data-notch> de qué lado quedó la muesca del iPhone en horizontal. iOS reserva el
 * mismo espacio a los dos lados; sabiendo cuál la tiene, la interfaz aprovecha el otro (styles.css).
 * Solo iOS: en Android el margen del otro lado puede ser la barra de navegación.
 */
export function useNotchSide() {
  useEffect(() => {
    if (!('standalone' in navigator)) return;
    const update = () => {
      // 90: girado a la izquierda, la parte de arriba del teléfono queda a la izquierda.
      const angle = window.orientation;
      const root = document.documentElement;
      if (angle === 90) root.dataset.notch = 'left';
      else if (angle === -90) root.dataset.notch = 'right';
      else delete root.dataset.notch;
    };
    update();
    window.addEventListener('orientationchange', update);
    // Girar de un lado al otro con la app en segundo plano no siempre avisa.
    window.addEventListener('pageshow', update);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('orientationchange', update);
      window.removeEventListener('pageshow', update);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('resize', update);
    };
  }, []);
}
