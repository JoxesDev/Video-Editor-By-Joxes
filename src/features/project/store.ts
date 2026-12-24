// SPDX-License-Identifier: GPL-3.0-or-later
import { create } from 'zustand';
import { videoOverlayOut, type AudioInfo, type EffectId, type VideoInfo } from '@/engine';
import { createId } from '@/shared/lib/time';
import {
  DEFAULT_STILL_DURATION,
  MAX_VOLUME,
  findSplitTarget,
  layoutClips,
  moveClip,
  nearestCut,
  splitClip,
  totalDuration,
  trimClip,
  type Clip,
} from './timeline';
import { DEFAULT_ASPECT, DEFAULT_FIT, aspectRatio, type AspectId, type VideoFit } from './aspect';
import { MIN_OVERLAY, coversCanvas, fitVideoOverlay, sameRatio, scaleLikeClip, splitOverlay, withSpeed, refitOverlay, newEffectOverlay, newImageOverlay, newTextOverlay, newVideoOverlay, type Overlay, type VideoOverlay } from './overlays';
import { MAX_SPEED, MIN_AUDIO, MIN_SPEED, audioDuration, canSplitAudio, type AudioClip } from './audio';

export interface MediaItem {
  id: string;
  name: string;
  file: File;
  kind: 'video' | 'image' | 'audio';
  /** `missing`: el proyecto se abrió sin este archivo (importado en modo ligero). */
  status: 'loading' | 'ready' | 'unsupported' | 'missing';
  /** Clave del archivo en el almacenamiento de proyectos (se asigna al guardarlo). */
  key?: string;
  info?: VideoInfo; // videos
  image?: { width: number; height: number }; // imágenes
  audio?: AudioInfo; // archivos de audio
  thumbnail?: string;
  /** Picos de audio (WAVEFORM_RATE por segundo); se calcula cuando se necesita mostrarla. */
  waveform?: Float32Array;
  /** Copia liviana para editar videos pesados: progreso 0–1, o lista/falló. */
  proxy?: { status: 'building' | 'ready' | 'failed'; progress: number };
  error?: string;
}

/** Lo que guarda el historial para deshacer/rehacer. */
interface Snapshot {
  aspect: AspectId;
  fit: VideoFit;
  clips: Clip[];
  overlays: Overlay[];
  audioClips: AudioClip[];
}

const HISTORY_LIMIT = 100;

/**
 * Modelo central del proyecto: medios importados, clips de la pista principal, capas
 * (texto/imagen) e historial. Cada cambio guarda el estado anterior para deshacer/rehacer.
 */
interface ProjectState {
  /** Relación de aspecto del lienzo. */
  aspect: AspectId;
  /** Cómo entra el video principal en el lienzo: con bandas o llenándolo. */
  fit: VideoFit;
  media: MediaItem[];
  clips: Clip[];
  overlays: Overlay[];
  audioClips: AudioClip[];
  /** Se selecciona un clip, una capa o un audio: uno solo a la vez. */
  selectedClipId: string | null;
  selectedOverlayId: string | null;
  selectedAudioId: string | null;
  past: Snapshot[];
  future: Snapshot[];

  addMedia: (file: File, kind: MediaItem['kind']) => string;
  updateMedia: (id: string, patch: Partial<MediaItem>) => void;

  /** Cambia el formato del lienzo (se puede deshacer). */
  setAspect: (aspect: AspectId) => void;
  /** Cambia el ajuste del video al lienzo (se puede deshacer). */
  setFit: (fit: VideoFit) => void;

  // Clips
  /**
   * Agrega un video, una imagen o un fondo al final del video principal. Devuelve el id del clip.
   * `fit`: ajuste propio al lienzo (si falta, el del proyecto).
   */
  addClip: (mediaId: string, fit?: VideoFit) => string | null;
  selectClip: (id: string | null) => void;
  splitAt: (time: number) => void;
  /** Divide en `time` lo que esté seleccionado (audio, capa o clip); sin selección, el clip bajo el cursor. */
  splitSelected: (time: number) => void;
  deleteClip: (id: string) => void;
  duplicateClip: (id: string) => void;
  moveClip: (id: string, toIndex: number) => void;
  trimClipLive: (id: string, range: { in: number; out: number }) => void;
  setClipVolumeLive: (id: string, volume: number) => void;
  /** Velocidad o filtro del clip, en vivo (sin historial; llamar antes a beginEdit). */
  updateClipLive: (id: string, patch: Partial<Pick<Clip, 'speed' | 'keepPitch' | 'filter' | 'transition'>>) => void;

  // Capas
  addTextOverlay: (start: number) => string;
  /** Reemplaza los subtítulos automáticos por estos (un solo paso de deshacer). */
  setSubtitles: (subtitles: Overlay[]) => void;
  addImageOverlay: (mediaId: string, start: number) => string | null;
  /** Video como capa sobre el video principal (picture-in-picture). */
  addVideoOverlay: (mediaId: string, start: number) => string | null;
  /** Agrega un efecto de video en `start` y lo selecciona. Devuelve su id. */
  addEffectOverlay: (effect: EffectId, start: number) => string;
  selectOverlay: (id: string | null) => void;
  /** Cambio en vivo (arrastrar, escribir): sin historial; llamar antes a beginEdit. */
  updateOverlayLive: (id: string, patch: Partial<Overlay>) => void;
  updateOverlay: (id: string, patch: Partial<Overlay>) => void;
  deleteOverlay: (id: string) => void;
  duplicateOverlay: (id: string) => void;
  moveOverlay: (id: string, start: number) => void;
  /** Divide una capa en `time` y selecciona la segunda parte. */
  splitOverlayAt: (id: string, time: number) => void;
  /** Velocidad de una capa de video (cambia cuánto dura, no qué parte se ve). */
  setOverlaySpeed: (id: string, speed: number) => void;
  /**
   * Pasa una capa de video o imagen al video principal, en el corte más cercano a donde estaba.
   * Devuelve el id del clip, o null si no se puede.
   */
  overlayToClip: (id: string) => string | null;
  /**
   * Saca un clip del video principal y lo deja como capa, en el mismo momento y con el mismo
   * tamaño. Devuelve el id de la capa, o null si no se puede.
   */
  clipToOverlay: (id: string) => string | null;
  trimOverlayLive: (id: string, range: { start: number; duration: number }) => void;

  // Pista de audio
  addAudioClip: (mediaId: string, start: number) => void;
  selectAudio: (id: string | null) => void;
  /** Cambio en vivo (volumen, fundidos, recortar): sin historial; llamar antes a beginEdit. */
  updateAudioLive: (id: string, patch: Partial<AudioClip>) => void;
  deleteAudio: (id: string) => void;
  duplicateAudio: (id: string) => void;
  moveAudio: (id: string, start: number) => void;
  splitAudioAt: (id: string, time: number) => void;
  /** Pasa el sonido de un clip a la pista de audio y silencia el clip (un solo paso de deshacer). */
  detachAudio: (clipId: string, audioMediaId: string, start: number) => void;

  /** Reemplaza todo el proyecto (al abrir uno guardado). Borra el historial. */
  replaceProject: (data: { aspect: AspectId; fit: VideoFit; media: MediaItem[]; clips: Clip[]; overlays: Overlay[]; audioClips: AudioClip[] }) => void;

  /** Guarda un punto de deshacer antes de una edición continua (arrastrar, escribir, deslizar). */
  beginEdit: () => void;
  undo: () => void;
  redo: () => void;
}

export const useProjectStore = create<ProjectState>((set, get) => {
  const snapshot = (s: ProjectState): Snapshot => ({
    aspect: s.aspect,
    fit: s.fit,
    clips: s.clips,
    overlays: s.overlays,
    audioClips: s.audioClips,
  });

  /** Aplica un cambio guardando el estado anterior en el historial. */
  const commit = (change: Partial<Snapshot>, patch: Partial<ProjectState> = {}) =>
    set((s) => ({
      ...patch,
      ...change,
      past: [...s.past, snapshot(s)].slice(-HISTORY_LIMIT),
      future: [],
    }));

  const keep = (list: { id: string }[], id: string | null) => (id && list.some((x) => x.id === id) ? id : null);

  const restore = (snap: Snapshot, s: ProjectState) => ({
    aspect: snap.aspect,
    fit: snap.fit,
    clips: snap.clips,
    overlays: snap.overlays,
    audioClips: snap.audioClips,
    selectedClipId: keep(snap.clips, s.selectedClipId),
    selectedOverlayId: keep(snap.overlays, s.selectedOverlayId),
    selectedAudioId: keep(snap.audioClips, s.selectedAudioId),
  });

  const mapAudio = (id: string, fn: (a: AudioClip) => AudioClip) =>
    get().audioClips.map((a) => (a.id === id ? fn(a) : a));
  /** Al seleccionar algo, se deselecciona lo demás. */
  const only = (kind: 'clip' | 'overlay' | 'audio', id: string | null) =>
    id
      ? {
          selectedClipId: kind === 'clip' ? id : null,
          selectedOverlayId: kind === 'overlay' ? id : null,
          selectedAudioId: kind === 'audio' ? id : null,
        }
      : {
          [kind === 'clip' ? 'selectedClipId' : kind === 'overlay' ? 'selectedOverlayId' : 'selectedAudioId']: null,
        };

  const mapOverlay = (id: string, fn: (o: Overlay) => Overlay) =>
    get().overlays.map((o) => (o.id === id ? fn(o) : o));

  return {
    aspect: DEFAULT_ASPECT,
    fit: DEFAULT_FIT,
    media: [],
    clips: [],
    overlays: [],
    audioClips: [],
    selectedClipId: null,
    selectedOverlayId: null,
    selectedAudioId: null,
    past: [],
    future: [],

    addMedia: (file, kind) => {
      const id = createId();
      set((s) => ({ media: [...s.media, { id, name: file.name, file, kind, status: 'loading' }] }));
      return id;
    },
    updateMedia: (id, patch) =>
      set((s) => ({ media: s.media.map((m) => (m.id === id ? { ...m, ...patch } : m)) })),

    setAspect: (aspect) => {
      const { aspect: current, overlays, media } = get();
      if (aspect === current) return;
      const imageRatio = (o: Overlay) => {
        const image = o.kind === 'image' ? media.find((m) => m.id === o.imageId)?.image : undefined;
        return image && image.height > 0 ? image.width / image.height : undefined;
      };
      commit({
        aspect,
        overlays: overlays.map((o) => refitOverlay(o, aspectRatio(current), aspectRatio(aspect), imageRatio(o))),
      });
    },

    setFit: (fit) => {
      if (fit !== get().fit) commit({ fit });
    },

    // ── Clips ──────────────────────────────────────────────────────────────
    addClip: (mediaId, fit) => {
      const media = get().media.find((m) => m.id === mediaId);
      const still = media?.kind === 'image' && media.status === 'ready';
      if (!still && !media?.info) return null;
      const clip: Clip = { id: createId(), mediaId, in: 0, out: still ? DEFAULT_STILL_DURATION : media!.info!.duration, volume: 1 };
      if (still) clip.still = true;
      if (fit) clip.fit = fit;
      commit({ clips: [...get().clips, clip] });
      return clip.id;
    },

    selectClip: (id) => set(only('clip', id)),

    splitAt: (time) => {
      const { clips, selectedClipId } = get();
      const target = findSplitTarget(layoutClips(clips), selectedClipId, time);
      if (!target) return;
      const result = splitClip(clips, target.id, time, createId());
      if (result) commit({ clips: result.clips }, { selectedClipId: result.rightId, selectedOverlayId: null });
    },

    splitSelected: (time) => {
      const { selectedAudioId, selectedOverlayId, splitAudioAt, splitOverlayAt, splitAt } = get();
      if (selectedAudioId) splitAudioAt(selectedAudioId, time);
      else if (selectedOverlayId) splitOverlayAt(selectedOverlayId, time);
      else splitAt(time);
    },

    deleteClip: (id) => commit({ clips: get().clips.filter((c) => c.id !== id) }, { selectedClipId: null }),

    duplicateClip: (id) => {
      const { clips } = get();
      const index = clips.findIndex((c) => c.id === id);
      if (index < 0) return;
      const copy: Clip = { ...clips[index], id: createId(), transition: undefined };
      const next = [...clips];
      next.splice(index + 1, 0, copy);
      commit({ clips: next }, { selectedClipId: copy.id });
    },

    moveClip: (id, toIndex) => {
      const { clips } = get();
      const next = moveClip(clips, id, toIndex);
      if (next.some((c, i) => c !== clips[i])) commit({ clips: next });
    },

    trimClipLive: (id, range) => {
      const { clips, media } = get();
      const clip = clips.find((c) => c.id === id);
      const duration = clip?.still ? Infinity : media.find((m) => m.id === clip?.mediaId)?.info?.duration;
      if (!clip || duration === undefined) return;
      set({ clips: trimClip(clips, id, range, duration) });
    },

    updateClipLive: (id, patch) =>
      set((s) => ({ clips: s.clips.map((c) => (c.id === id ? { ...c, ...patch } : c)) })),

    setClipVolumeLive: (id, volume) =>
      set((s) => ({
        clips: s.clips.map((c) => (c.id === id ? { ...c, volume: Math.max(0, Math.min(MAX_VOLUME, volume)) } : c)),
      })),

    // ── Capas ──────────────────────────────────────────────────────────────
    addTextOverlay: (start) => {
      const overlay = newTextOverlay(createId(), Math.max(0, start));
      commit({ overlays: [...get().overlays, overlay] }, { selectedOverlayId: overlay.id, selectedClipId: null });
      return overlay.id;
    },

    setSubtitles: (subtitles) => {
      const rest = get().overlays.filter((o) => !(o.kind === 'text' && o.subtitle));
      commit({ overlays: [...rest, ...subtitles] }, { selectedOverlayId: null });
    },

    addImageOverlay: (mediaId, start) => {
      const media = get().media.find((m) => m.id === mediaId);
      if (media?.kind !== 'image' || media.status !== 'ready') return null;
      const overlay = newImageOverlay(createId(), mediaId, Math.max(0, start));
      commit({ overlays: [...get().overlays, overlay] }, { selectedOverlayId: overlay.id, selectedClipId: null });
      return overlay.id;
    },

    addVideoOverlay: (mediaId, start) => {
      const media = get().media.find((m) => m.id === mediaId);
      if (media?.kind !== 'video' || media.status !== 'ready' || !media.info) return null;
      const overlay = newVideoOverlay(createId(), mediaId, Math.max(0, start), media.info);
      commit({ overlays: [...get().overlays, overlay] }, only('overlay', overlay.id));
      return overlay.id;
    },

    addEffectOverlay: (effect, start) => {
      const overlay = newEffectOverlay(createId(), effect, Math.max(0, start));
      commit({ overlays: [...get().overlays, overlay] }, only('overlay', overlay.id));
      return overlay.id;
    },

    selectOverlay: (id) => set(only('overlay', id)),

    updateOverlayLive: (id, patch) => set({ overlays: mapOverlay(id, (o) => ({ ...o, ...patch }) as Overlay) }),

    updateOverlay: (id, patch) => commit({ overlays: mapOverlay(id, (o) => ({ ...o, ...patch }) as Overlay) }),

    deleteOverlay: (id) =>
      commit({ overlays: get().overlays.filter((o) => o.id !== id) }, { selectedOverlayId: null }),

    duplicateOverlay: (id) => {
      const source = get().overlays.find((o) => o.id === id);
      if (!source) return;
      // La copia empieza justo cuando termina la original.
      const copy: Overlay = {
        ...source,
        id: createId(),
        start: source.start + source.duration,
      };
      commit({ overlays: [...get().overlays, copy] }, { selectedOverlayId: copy.id });
    },

    moveOverlay: (id, start) => commit({ overlays: mapOverlay(id, (o) => ({ ...o, start: Math.max(0, start) })) }),

    splitOverlayAt: (id, time) => {
      const source = get().overlays.find((o) => o.id === id);
      const parts = source && splitOverlay(source, time, createId());
      if (!parts) return;
      // Las dos partes quedan juntas en el orden de dibujo.
      commit({ overlays: get().overlays.flatMap((o) => (o.id === id ? parts : [o])) }, only('overlay', parts[1].id));
    },

    setOverlaySpeed: (id, speed) => {
      const o = get().overlays.find((x) => x.id === id);
      if (o?.kind !== 'video' || (o.speed ?? 1) === speed) return;
      const fileDuration = get().media.find((m) => m.id === o.videoId)?.info?.duration ?? Infinity;
      commit({ overlays: mapOverlay(id, () => withSpeed(o, speed, fileDuration)) });
    },

    overlayToClip: (id) => {
      const { overlays, clips, media, aspect, fit } = get();
      const canvas = aspectRatio(aspect);
      const o = overlays.find((x) => x.id === id);
      if (o?.kind !== 'video' && o?.kind !== 'image') return null;
      const item = media.find((m) => m.id === (o.kind === 'video' ? o.videoId : o.imageId));
      if (!item) return null;
      const clip: Clip = { id: createId(), mediaId: item.id, in: 0, out: o.duration, volume: 1 };
      if (o.kind === 'video') {
        clip.in = o.in;
        clip.out = Math.min(item.info?.duration ?? Infinity, videoOverlayOut(o));
        if (item.info?.hasAudio) clip.volume = o.volume;
        if ((o.speed ?? 1) !== 1) clip.speed = o.speed;
        if (o.keepPitch === false) clip.keepPitch = false;
      } else {
        clip.still = true;
      }
      if (o.filter) clip.filter = o.filter;
      // Si tapaba toda la pantalla y el ajuste del proyecto le pondría bandas, la sigue llenando.
      const ratio = o.kind === 'video' ? o.aspect : item.image && item.image.width / item.image.height;
      if (ratio && fit !== 'cover' && !sameRatio(ratio, canvas) && coversCanvas(o, canvas, ratio)) clip.fit = 'cover';
      const next = [...clips];
      next.splice(nearestCut(clips, o.start), 0, clip);
      commit({ clips: next, overlays: overlays.filter((x) => x.id !== id) }, only('clip', clip.id));
      return clip.id;
    },

    clipToOverlay: (id) => {
      const { overlays, clips, media, aspect, fit } = get();
      const clip = layoutClips(clips).find((c) => c.id === id);
      const item = media.find((m) => m.id === clip?.mediaId);
      if (!clip || !item) return null;
      const canvas = aspectRatio(aspect);
      const place = { start: clip.start, duration: Math.max(MIN_OVERLAY, clip.end - clip.start), filter: clip.filter ?? null };
      let overlay: Overlay;
      if (clip.still) {
        const ratio = item.image ? item.image.width / item.image.height : canvas;
        overlay = { ...newImageOverlay(createId(), item.id, 0), ...place, scale: scaleLikeClip('image', ratio, canvas, clip.fit ?? fit) };
      } else {
        if (!item.info) return null;
        const base = newVideoOverlay(createId(), item.id, 0, item.info);
        const video: VideoOverlay = {
          ...base,
          ...place,
          in: clip.in,
          volume: item.info.hasAudio ? clip.volume : 0,
          scale: scaleLikeClip('video', base.aspect, canvas, clip.fit ?? fit),
        };
        if ((clip.speed ?? 1) !== 1) video.speed = clip.speed;
        if (clip.keepPitch === false) video.keepPitch = false;
        overlay = fitVideoOverlay(video, item.info.duration);
      }
      // Debajo de las demás capas: el video principal también estaba debajo de ellas.
      commit({ clips: clips.filter((c) => c.id !== id), overlays: [overlay, ...overlays] }, only('overlay', overlay.id));
      return overlay.id;
    },

    trimOverlayLive: (id, range) =>
      set({
        overlays: mapOverlay(id, (o) => {
          let start = Math.max(0, range.start);
          let duration = Math.max(MIN_OVERLAY, range.duration - (start - range.start));
          if (o.kind !== 'video') return { ...o, start, duration };
          // Video: el borde izquierdo también corre el inicio dentro del archivo, y no se
          // puede alargar más allá del principio o del final del archivo.
          const fileDuration = get().media.find((m) => m.id === o.videoId)?.info?.duration ?? Infinity;
          const speed = o.speed ?? 1;
          const end = start + duration;
          let inPoint = o.in + (start - o.start) * speed;
          if (inPoint < 0) {
            start -= inPoint / speed;
            inPoint = 0;
          }
          const maxIn = Math.max(0, fileDuration - MIN_OVERLAY * speed);
          if (inPoint > maxIn) {
            start -= (inPoint - maxIn) / speed;
            inPoint = maxIn;
          }
          duration = Math.max(MIN_OVERLAY, Math.min(end - start, (fileDuration - inPoint) / speed));
          return { ...o, start, in: inPoint, duration };
        }),
      }),

    // ── Pista de audio ─────────────────────────────────────────────────────
    addAudioClip: (mediaId, start) => {
      const media = get().media.find((m) => m.id === mediaId);
      if (!media?.audio) return;
      let out = media.audio.duration;
      // Si hay video y la música es más larga, se corta donde termina el video (se puede alargar).
      const videoEnd = totalDuration(get().clips);
      if (videoEnd > start + 1 && start + out > videoEnd) out = videoEnd - start;
      const clip: AudioClip = { id: createId(), mediaId, start, in: 0, out, volume: 1, fadeIn: 0, fadeOut: 0 };
      commit({ audioClips: [...get().audioClips, clip] }, only('audio', clip.id));
    },

    selectAudio: (id) => set(only('audio', id)),

    updateAudioLive: (id, patch) =>
      set({
        audioClips: mapAudio(id, (a) => {
          const media = get().media.find((m) => m.id === a.mediaId);
          const max = media?.audio?.duration ?? Infinity;
          const next = { ...a, ...patch };
          // Recorte dentro del archivo y con un largo mínimo
          const speed = Math.max(MIN_SPEED, Math.min(MAX_SPEED, next.speed ?? 1));
          if (next.speed !== undefined) next.speed = speed;
          const min = MIN_AUDIO * Math.min(1, speed);
          next.in = Math.max(0, Math.min(next.in, max - min));
          next.out = Math.min(max, Math.max(next.out, next.in + min));
          next.start = Math.max(0, next.start);
          return next;
        }),
      }),

    deleteAudio: (id) =>
      commit({ audioClips: get().audioClips.filter((a) => a.id !== id) }, { selectedAudioId: null }),

    duplicateAudio: (id) => {
      const source = get().audioClips.find((a) => a.id === id);
      if (!source) return;
      const copy: AudioClip = { ...source, id: createId(), start: source.start + audioDuration(source) };
      commit({ audioClips: [...get().audioClips, copy] }, only('audio', copy.id));
    },

    moveAudio: (id, start) => commit({ audioClips: mapAudio(id, (a) => ({ ...a, start: Math.max(0, start) })) }),

    detachAudio: (clipId, audioMediaId, start) => {
      const clip = get().clips.find((c) => c.id === clipId);
      if (!clip) return;
      const audio: AudioClip = {
        id: createId(),
        mediaId: audioMediaId,
        start,
        in: clip.in,
        out: clip.out,
        volume: clip.volume || 1,
        fadeIn: 0,
        fadeOut: 0,
      };
      // El audio extraído suena igual que el clip.
      if ((clip.speed ?? 1) !== 1) Object.assign(audio, { speed: clip.speed, keepPitch: clip.keepPitch });
      commit(
        {
          clips: get().clips.map((c) => (c.id === clipId ? { ...c, volume: 0 } : c)),
          audioClips: [...get().audioClips, audio],
        },
        only('audio', audio.id),
      );
    },

    splitAudioAt: (id, time) => {
      const a = get().audioClips.find((x) => x.id === id);
      if (!a || !canSplitAudio(a, time)) return;
      const cut = a.in + (time - a.start) * (a.speed ?? 1);
      const left: AudioClip = { ...a, out: cut, fadeOut: 0 };
      const right: AudioClip = { ...a, id: createId(), start: time, in: cut, fadeIn: 0 };
      commit(
        { audioClips: get().audioClips.flatMap((x) => (x.id === id ? [left, right] : [x])) },
        only('audio', right.id),
      );
    },

    replaceProject: (data) =>
      set({
        ...data,
        selectedClipId: null,
        selectedOverlayId: null,
        selectedAudioId: null,
        past: [],
        future: [],
      }),

    // ── Historial ──────────────────────────────────────────────────────────
    beginEdit: () => set((s) => ({ past: [...s.past, snapshot(s)].slice(-HISTORY_LIMIT), future: [] })),

    undo: () =>
      set((s) => {
        const previous = s.past.at(-1);
        if (!previous) return s;
        return { ...restore(previous, s), past: s.past.slice(0, -1), future: [snapshot(s), ...s.future] };
      }),

    redo: () =>
      set((s) => {
        const [next, ...rest] = s.future;
        if (!next) return s;
        return { ...restore(next, s), past: [...s.past, snapshot(s)], future: rest };
      }),
  };
});
