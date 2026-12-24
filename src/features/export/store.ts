// SPDX-License-Identifier: GPL-3.0-or-later
import { create } from 'zustand';
import { ExportCancelledError, loadExporter } from '@/engine';
import { aspectRatio, buildComposition, canvasSize, getImage, resolveAudio, sourcePool, useProjectStore, type AspectId, type VideoFit } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';

/** Lado corto del video exportado; el otro lado sale del formato del proyecto. */
export const RESOLUTIONS = { '720p': 720, '1080p': 1080 } as const;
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
  /** El usuario eligió resolución o fps a mano (entonces no se cambian solos). */
  touched: boolean;
  status: 'idle' | 'exporting' | 'done' | 'error';
  progress: number;
  startedAt: number;
  result: ExportedFile | null;
  error: string | null;

  setResolution: (r: Resolution) => void;
  setFps: (fps: number) => void;
  /** Ajusta resolución y fps a los de los videos del proyecto, si no se eligieron a mano. */
  applySuggestion: (s: { resolution: Resolution; fps: number }) => void;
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
  touched: false,
  status: 'idle',
  progress: 0,
  startedAt: 0,
  result: null,
  error: null,

  setResolution: (resolution) => set({ resolution, touched: true }),
  setFps: (fps) => set({ fps, touched: true }),
  applySuggestion: ({ resolution, fps }) => {
    if (!get().touched) set({ resolution, fps });
  },

  start: async () => {
    if (get().status === 'exporting') return;
    get().reset();
    const { resolution, fps } = get();
    const { aspect, fit, clips, overlays, audioClips } = useProjectStore.getState();
    const comp = buildComposition(clips, overlays, audioClips);
    usePlaybackStore.getState().player?.pause();

    controller = new AbortController();
    const startedAt = performance.now();
    set({ status: 'exporting', progress: 0, startedAt, error: null });
    const releaseScreen = await keepScreenOn();

    try {
      const exportComposition = await loadExporter();
      const out = await exportComposition(comp, (id) => sourcePool.get(id), {
        ...canvasSize(aspect, RESOLUTIONS[resolution]),
        fps,
        fit,
        getImage,
        resolveAudio,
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

/**
 * Resolución y fps que convienen según los videos del proyecto: exportar más que el original
 * no mejora la calidad, solo hace el archivo más pesado y la exportación más lenta.
 */
export function suggestExport(
  sources: { width: number; height: number; fps: number }[],
  aspect: AspectId,
  fit: VideoFit,
): {
  resolution: Resolution;
  fps: number;
  sourceFps: number;
  sourceHeight: number;
} {
  if (sources.length === 0) return { resolution: '1080p', fps: 30, sourceFps: 30, sourceHeight: 1080 };
  const sourceFps = Math.max(...sources.map((s) => s.fps));
  // Lado corto que debe tener el lienzo para que el video, ajustado o recortado, no pierda detalle.
  const ratio = aspectRatio(aspect);
  const sourceHeight = Math.max(
    ...sources.map((s) => {
      const width = (fit === 'cover' ? Math.min : Math.max)(s.width, s.height * ratio);
      return Math.min(width, width / ratio);
    }),
  );
  const fps = FPS_OPTIONS.reduce((best, f) => (Math.abs(f - sourceFps) < Math.abs(best - sourceFps) ? f : best), 30);
  return { resolution: sourceHeight > 800 ? '1080p' : '720p', fps, sourceFps, sourceHeight };
}
