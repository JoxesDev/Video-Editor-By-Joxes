// SPDX-License-Identifier: GPL-3.0-or-later
import { create } from 'zustand';
import { ExportCancelledError, exportComposition } from '@/engine';
import { buildComposition, getImage, sourcePool, useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';

export const RESOLUTIONS = {
  '720p': { width: 1280, height: 720 },
  '1080p': { width: 1920, height: 1080 },
} as const;
export type Resolution = keyof typeof RESOLUTIONS;
export const FPS_OPTIONS = [24, 30, 60] as const;

export interface ExportedFile {
  url: string;
  file: File;
  codec: string;
  audioCodec: string | null;
  audioSkipped: boolean;
  seconds: number; // lo que tardó
}

interface ExportState {
  resolution: Resolution;
  fps: number;
  status: 'idle' | 'exporting' | 'done' | 'error';
  progress: number;
  startedAt: number;
  result: ExportedFile | null;
  error: string | null;

  setResolution: (r: Resolution) => void;
  setFps: (fps: number) => void;
  start: () => Promise<void>;
  cancel: () => void;
  reset: () => void;
}

let controller: AbortController | null = null;

/** Mantiene la pantalla encendida mientras se exporta (si el navegador lo permite). */
async function keepScreenOn(): Promise<() => void> {
  try {
    const lock = await navigator.wakeLock?.request('screen');
    return () => void lock?.release();
  } catch {
    return () => {};
  }
}

export const useExportStore = create<ExportState>((set, get) => ({
  resolution: '1080p',
  fps: 30,
  status: 'idle',
  progress: 0,
  startedAt: 0,
  result: null,
  error: null,

  setResolution: (resolution) => set({ resolution }),
  setFps: (fps) => set({ fps }),

  start: async () => {
    if (get().status === 'exporting') return;
    get().reset();
    const { resolution, fps } = get();
    const { clips, overlays } = useProjectStore.getState();
    const comp = buildComposition(clips, overlays);
    usePlaybackStore.getState().player?.pause();

    controller = new AbortController();
    const startedAt = performance.now();
    set({ status: 'exporting', progress: 0, startedAt, error: null });
    const releaseScreen = await keepScreenOn();

    try {
      const out = await exportComposition(comp, (id) => sourcePool.get(id), {
        ...RESOLUTIONS[resolution],
        fps,
        getImage,
        signal: controller.signal,
        onProgress: (progress) => set({ progress }),
      });
      const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');
      const file = new File([out.blob], `video-${stamp}.${out.extension}`, { type: out.mimeType });
      set({
        status: 'done',
        progress: 1,
        result: {
          url: URL.createObjectURL(file),
          file,
          codec: out.codec,
          audioCodec: out.audioCodec,
          audioSkipped: out.audioSkipped,
          seconds: (performance.now() - startedAt) / 1000,
        },
      });
    } catch (err) {
      if (err instanceof ExportCancelledError) set({ status: 'idle', progress: 0 });
      else set({ status: 'error', error: err instanceof Error ? err.message : String(err) });
    } finally {
      releaseScreen();
      controller = null;
    }
  },

  cancel: () => controller?.abort(),

  reset: () => {
    const { result } = get();
    if (result) URL.revokeObjectURL(result.url);
    set({ status: 'idle', progress: 0, result: null, error: null });
  },
}));
