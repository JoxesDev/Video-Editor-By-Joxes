// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect } from 'react';
import { useUpdateStore } from '../store';

const CHECK_EVERY_MS = 5 * 60 * 1000; // cada 5 minutos

/**
 * Revisa si hay una versión nueva al abrir la app, cada 5 minutos y cada vez que
 * la app vuelve al frente (por ejemplo, al volver a abrir la PWA en el celular).
 */
export function useUpdateChecker() {
  const check = useUpdateStore((s) => s.check);

  useEffect(() => {
    void check();
    const interval = window.setInterval(() => void check(), CHECK_EVERY_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void check();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onVisible);
    };
  }, [check]);
}
