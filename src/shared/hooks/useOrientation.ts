// SPDX-License-Identifier: GPL-3.0-or-later
import { useSyncExternalStore } from 'react';

const query = '(orientation: portrait) and (max-width: 820px)';

function subscribe(callback: () => void) {
  const mql = window.matchMedia(query);
  mql.addEventListener('change', callback);
  return () => mql.removeEventListener('change', callback);
}

/** true cuando es un celular en vertical (el editor necesita horizontal). */
export function useIsPhonePortrait(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
