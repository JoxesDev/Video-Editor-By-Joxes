// SPDX-License-Identifier: GPL-3.0-or-later
import { create } from 'zustand';

interface ToastState {
  message: string | null;
  id: number;
}

export const useToastStore = create<ToastState>(() => ({ message: null, id: 0 }));

let timer: number | undefined;

/** Muestra un aviso breve en pantalla. */
export function toast(message: string, ms = 2600): void {
  window.clearTimeout(timer);
  useToastStore.setState((s) => ({ message, id: s.id + 1 }));
  timer = window.setTimeout(() => useToastStore.setState({ message: null }), ms);
}
