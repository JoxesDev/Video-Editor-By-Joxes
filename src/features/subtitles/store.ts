// SPDX-License-Identifier: GPL-3.0-or-later
import { create } from 'zustand';
import { mixAudio, type TextOverlay } from '@/engine';
import { buildComposition, newTextOverlay, sourcePool, useProjectStore } from '@/features/project';
import { createId } from '@/shared/lib/time';
import { toCaptions } from './lib/captions';
import { isLowMemoryDevice, transcribe, type WhisperModel } from './lib/transcribe';
import { usePlaybackStore } from '@/features/preview';

export type SubtitleStatus = 'idle' | 'audio' | 'download' | 'loading' | 'transcribing' | 'done' | 'error';

export const LANGUAGES = [
  { id: 'es', label: 'Español' },
  { id: 'en', label: 'Inglés' },
  { id: 'pt', label: 'Portugués' },
  { id: 'auto', label: 'Detectar' },
] as const;

interface SubtitlesState {
  status: SubtitleStatus;
  progress: number; // 0–1 de la etapa actual
  device: string | null;
  count: number;
  error: string | null;
  model: WhisperModel;
  language: string;
  setModel: (m: WhisperModel) => void;
  setLanguage: (l: string) => void;
  generate: () => Promise<void>;
  cancel: () => void;
  reset: () => void;
}

let controller: AbortController | null = null;

export const useSubtitlesStore = create<SubtitlesState>((set, get) => ({
  status: 'idle',
  progress: 0,
  device: null,
  count: 0,
  error: null,
  // En celulares, el modelo chico por defecto: el grande puede no caber en la memoria.
  model: isLowMemoryDevice() ? 'tiny' : 'base',
  language: 'es',
  setModel: (model) => set({ model }),
  setLanguage: (language) => set({ language }),
  reset: () => set({ status: 'idle', progress: 0, error: null }),
  cancel: () => {
    controller?.abort();
    controller = null;
    set({ status: 'idle', progress: 0 });
  },

  generate: async () => {
    const { clips, overlays } = useProjectStore.getState();
    const comp = buildComposition(clips, overlays);
    const videoEnd = Math.max(0, ...comp.clips.map((c) => c.start + (c.out - c.in) / (c.speed ?? 1)));
    if (videoEnd <= 0) {
      set({ status: 'error', error: 'Agrega un video con voz primero.' });
      return;
    }
    controller?.abort();
    controller = new AbortController();
    const signal = controller.signal;
    set({ status: 'audio', progress: 0, error: null, count: 0 });
    // Pausar libera los decodificadores de la reproducción mientras trabaja Whisper.
    usePlaybackStore.getState().player?.pause();

    try {
      // Whisper trabaja con audio a 16 kHz en mono: se mezcla así el audio del proyecto.
      const buffer = await mixAudio(comp, (id) => sourcePool.get(id), 0, videoEnd, 16000, 1);
      const audio = buffer.getChannelData(0).slice();
      let peak = 0;
      for (let i = 0; i < audio.length; i += 64) peak = Math.max(peak, Math.abs(audio[i]));
      if (peak < 1e-3) throw new Error('El video no tiene audio (o está en silencio).');
      if (signal.aborted) return;

      const { model, language } = get();
      const segments = await transcribe(
        audio,
        model,
        language === 'auto' ? null : language,
        {
          onDownload: (p) => set({ status: 'download', progress: p }),
          onStatus: (status, device) => set({ status, device, progress: 0 }),
          onProgress: (sec) => set({ progress: Math.min(1, sec / videoEnd) }),
        },
        signal,
      );

      const captions = toCaptions(segments);
      const subs: TextOverlay[] = captions.map((c) => {
        const base = newTextOverlay(createId(), c.start);
        return {
          ...base,
          duration: c.end - c.start,
          text: c.text,
          y: 0.86,
          scale: 0.7,
          stroke: { ...base.stroke, enabled: true },
          shadow: { ...base.shadow, enabled: false },
          subtitle: true,
        };
      });
      useProjectStore.getState().setSubtitles(subs);
      set({ status: 'done', count: subs.length, progress: 1 });
    } catch (err) {
      if (signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) return;
      console.error(err);
      const msg = err instanceof Error ? err.message : String(err);
      set({
        status: 'error',
        error: /fetch|network|load failed/i.test(msg)
          ? 'No se pudo descargar el modelo de voz. Revisa tu conexión a internet e inténtalo de nuevo.'
          : msg,
      });
    } finally {
      if (controller?.signal === signal) controller = null;
    }
  },
}));
