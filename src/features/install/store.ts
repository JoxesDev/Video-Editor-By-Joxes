// SPDX-License-Identifier: GPL-3.0-or-later
import { create } from 'zustand';

/** Evento de Chrome/Android para mostrar el diálogo de instalación propio del sistema. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export type InstallPlatform = 'ios' | 'android' | 'other';

const ua = navigator.userAgent;
export const platform: InstallPlatform =
  /iPhone|iPad|iPod/i.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1)
    ? 'ios'
    : /Android/i.test(ua)
      ? 'android'
      : 'other';

/** Safari de verdad (en iPhone, Chrome/Firefox/Edge se identifican con CriOS/FxiOS/EdgiOS). */
export const isIosSafari = platform === 'ios' && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);

/** ¿Ya se está usando como app instalada (desde el ícono de inicio)? */
export const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  window.matchMedia('(display-mode: fullscreen)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const DISMISS_KEY = 'install-guide-dismissed';
const wasDismissed = () => {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
};

interface InstallState {
  open: boolean;
  promptEvent: BeforeInstallPromptEvent | null;
  show: () => void;
  dismiss: () => void;
  /** Android/Chrome: abre el diálogo del sistema. Devuelve false si no está disponible. */
  installNow: () => Promise<boolean>;
}

export const useInstallStore = create<InstallState>((set, get) => ({
  // Se muestra sola en celulares cuando se abre desde el navegador.
  open: platform !== 'other' && !isInstalled() && !wasDismissed(),
  promptEvent: null,
  show: () => set({ open: true }),
  dismiss: () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* modo privado: no importa */
    }
    set({ open: false });
  },
  installNow: async () => {
    const e = get().promptEvent;
    if (!e) return false;
    await e.prompt();
    const { outcome } = await e.userChoice;
    set({ promptEvent: null, open: outcome !== 'accepted' });
    return true;
  },
}));

// Hay que escucharlo apenas carga la página: Chrome lo dispara una sola vez.
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  useInstallStore.setState({ promptEvent: e as BeforeInstallPromptEvent });
});
window.addEventListener('appinstalled', () => useInstallStore.setState({ open: false, promptEvent: null }));
