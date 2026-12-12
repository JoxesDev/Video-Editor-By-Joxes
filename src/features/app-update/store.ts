// SPDX-License-Identifier: GPL-3.0-or-later
import { create } from 'zustand';
import { currentBuild, isDifferentBuild, type BuildInfo } from '@/shared/lib/version';

type CheckStatus = 'idle' | 'checking' | 'up-to-date' | 'error';

interface UpdateState {
  status: CheckStatus;
  latest: BuildInfo | null; // versión nueva disponible (null si estás al día)
  dismissedCommit: string | null; // el usuario dijo "Ahora no" a esta versión
  check: () => Promise<void>;
  dismiss: () => void;
}

export const useUpdateStore = create<UpdateState>((set, get) => ({
  status: 'idle',
  latest: null,
  dismissedCommit: null,

  check: async () => {
    if (get().status === 'checking') return;
    set({ status: 'checking' });
    try {
      // no-store + parámetro único: evita que el navegador o la PWA usen una copia vieja.
      const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`); // en `npm run dev` no existe: normal
      const remote = (await res.json()) as BuildInfo;
      if (isDifferentBuild(remote, currentBuild)) {
        set({ status: 'idle', latest: remote });
      } else {
        set({ status: 'up-to-date', latest: null });
      }
    } catch {
      set({ status: 'error' });
    }
  },

  dismiss: () => set((s) => ({ dismissedCommit: s.latest?.commit ?? null })),
}));
