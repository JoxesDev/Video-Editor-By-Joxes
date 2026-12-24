// SPDX-License-Identifier: GPL-3.0-or-later
import type { AudioBufferSink, VideoSample } from 'mediabunny';
import type { VideoSource } from '../decode/VideoSource';
import type { Renderer2D } from '../render/Renderer2D';
import { overlaysAt, videoOverlayOut, videoOverlayTime, type CompositionOverlay, type VideoOverlay } from '../render/overlays';
import type { FilterSettings } from '../render/filters';
import type { Transition, TransitionType } from '../render/transitions';
import type { Layer, Scene, VideoFit } from '../render/Renderer2D';
import { AudioFxReader, hasAudioFx, type AudioFx } from '../audio/AudioFxReader';

/** Un clip ya ubicado en la línea de tiempo. Todos los tiempos en segundos. */
export interface CompositionClip {
  id: string;
  sourceId: string;
  start: number; // posición en la línea de tiempo
  in: number; // inicio dentro del archivo original
  out: number; // fin dentro del archivo original
  volume: number; // 1 = original, 0 = silencio, hasta 2
  speed?: number; // 1 = normal, 0.5 = cámara lenta, 2 = el doble de rápido
  keepPitch?: boolean; // conservar el tono al cambiar la velocidad (por defecto, sí)
  filter?: FilterSettings | null;
  /** Clip fijo: una imagen (`sourceId` es el id de la imagen) en vez de un video. */
  still?: boolean;
  /** Ajuste propio al lienzo; si falta, el del proyecto. */
  fit?: VideoFit;
  /** Transición desde el clip anterior (los dos se superponen `duration` segundos). */
  transition?: Transition | null;
}

/** Clip de la pista de audio (música, efectos): se ubica libremente en el tiempo. */
export interface CompositionAudio {
  id: string;
  sourceId: string;
  start: number;
  in: number;
  out: number;
  volume: number;
  fadeIn: number; // segundos
  fadeOut: number;
  speed?: number;
  /** Tono, ecualizador y efecto de voz. */
  fx?: AudioFx;
}

/** Un trozo de audio a mezclar: el sonido de un clip de video o un clip de la pista de audio. */
export interface AudioItem {
  sourceId: string;
  start: number; // en la línea de tiempo
  in: number;
  out: number;
  speed: number;
  /** Volumen a lo largo del tiempo (puntos [tiempo, ganancia]). */
  gain: [number, number][];
  /** Solo si el sonido se procesa (velocidad y, en la pista de audio, tono, ecualizador o voz). */
  fx?: AudioFx;
  /** Clip, capa o audio del que sale. */
  id: string;
}

/** Un video solo se procesa si cambió su velocidad (para conservar el tono, o no). */
const videoFx = (v: { speed?: number; keepPitch?: boolean }): AudioFx | undefined =>
  (v.speed ?? 1) !== 1 ? { keepPitch: v.keepPitch } : undefined;

export function audioItems(comp: Composition): AudioItem[] {
  const items: AudioItem[] = [];
  comp.clips.forEach((c, i) => {
    if (c.volume > 0 && !c.still) items.push({ id: c.id, fx: videoFx(c), sourceId: c.sourceId, start: c.start, in: c.in, out: c.out, speed: clipSpeed(c), gain: gainPoints(comp, i) });
  });
  for (const a of comp.audio ?? []) {
    if (a.volume <= 0) continue;
    const speed = a.speed ?? 1;
    const end = a.start + (a.out - a.in) / speed;
    const fi = Math.min(a.fadeIn, (end - a.start) / 2);
    const fo = Math.min(a.fadeOut, (end - a.start) / 2);
    const gain: [number, number][] = fi > 0 ? [[a.start, 0], [a.start + fi, a.volume]] : [[a.start, a.volume]];
    if (fo > 0) gain.push([end - fo, a.volume], [end, 0]);
    else gain.push([end, a.volume]);
    items.push({ sourceId: a.sourceId, start: a.start, in: a.in, out: a.out, speed, gain, id: a.id, fx: a.fx && hasAudioFx(speed, a.fx) ? a.fx : speed !== 1 ? {} : undefined });
  }
  // El sonido de las capas de video
  for (const o of comp.overlays) {
    if (o.kind !== 'video' || o.volume <= 0) continue;
    const end = o.start + o.duration;
    items.push({ id: o.id, fx: videoFx(o), sourceId: o.videoId, start: o.start, in: o.in, out: videoOverlayOut(o), speed: o.speed ?? 1, gain: [[o.start, o.volume], [end, o.volume]] });
  }
  return items;
}

export const itemEnd = (it: AudioItem) => it.start + (it.out - it.in) / it.speed;
/** Final del trozo en el reloj de audio. */
const toCtxEnd = (it: AudioItem, ctxStart: number, timeStart: number) => ctxStart + (itemEnd(it) - timeStart);
const itemToTimeline = (it: AudioItem, src: number) => it.start + (src - it.in) / it.speed;
const itemToSource = (it: AudioItem, t: number) => it.in + (t - it.start) * it.speed;

/** Velocidad del clip (1 si no tiene). */
export const clipSpeed = (c: CompositionClip) => c.speed ?? 1;
/** Cuánto dura el clip en la línea de tiempo. */
export const clipLength = (c: CompositionClip) => (c.out - c.in) / clipSpeed(c);
/** Tiempo de la línea de tiempo → tiempo dentro del archivo. */
export const toSourceTime = (c: CompositionClip, t: number) => c.in + (t - c.start) * clipSpeed(c);
/** Clips visibles en un instante: uno, o dos durante una transición. */
export interface ActiveClips {
  main: CompositionClip;
  mainTime: number; // tiempo en el archivo del clip principal
  prev?: CompositionClip; // el clip que se va (durante una transición)
  prevTime?: number;
  transition?: TransitionType;
  progress?: number;
}

export function activeAt(comp: Composition, t: number): ActiveClips | null {
  const { clips } = comp;
  // El último clip que contiene t (durante una transición, el que entra).
  for (let i = clips.length - 1; i >= 0; i--) {
    const main = clips[i];
    if (t < main.start || t >= main.start + clipLength(main)) continue;
    const hit: ActiveClips = { main, mainTime: toSourceTime(main, t) };
    const prev = clips[i - 1];
    const tr = main.transition;
    if (tr && prev && t < main.start + tr.duration && t < prev.start + clipLength(prev)) {
      hit.prev = prev;
      hit.prevTime = toSourceTime(prev, t);
      hit.transition = tr.type;
      hit.progress = (t - main.start) / tr.duration;
    }
    return hit;
  }
  // Justo al final: el último cuadro del último clip.
  const last = clips.at(-1);
  if (last && t >= comp.duration - 1e-6 && t >= last.start) return { main: last, mainTime: last.out - 0.001 };
  return null;
}

/**
 * Volumen del clip a lo largo del tiempo (puntos [tiempo, ganancia]): sube al entrar con una
 * transición y baja si el siguiente clip entra con una. Sirve para mezclar el audio en cruce.
 */
export function gainPoints(comp: Composition, index: number): [number, number][] {
  const clip = comp.clips[index];
  const next = comp.clips[index + 1];
  const start = clip.start;
  const end = clip.start + clipLength(clip);
  const v = clip.volume;
  const fadeIn = index > 0 ? (clip.transition?.duration ?? 0) : 0;
  const fadeOut = next?.transition?.duration ?? 0;
  const pts: [number, number][] = fadeIn > 0 ? [[start, 0], [start + fadeIn, v]] : [[start, v]];
  if (fadeOut > 0) pts.push([end - fadeOut, v], [end, 0]);
  else pts.push([end, v]);
  return pts;
}

/** Programa los puntos de volumen en un AudioParam a partir del instante `fromT`. */
export function scheduleGain(
  param: AudioParam,
  pts: [number, number][],
  fromT: number,
  toCtx: (t: number) => number,
): void {
  let value = pts[0][1];
  for (let i = 0; i < pts.length; i++) {
    const [t, v] = pts[i];
    if (t <= fromT) value = v;
    else {
      const [t0, v0] = pts[i - 1] ?? [t, v];
      if (t0 < fromT) value = v0 + ((v - v0) * (fromT - t0)) / (t - t0);
      break;
    }
  }
  param.setValueAtTime(value, Math.max(0, toCtx(fromT)));
  for (const [t, v] of pts) if (t > fromT) param.linearRampToValueAtTime(v, Math.max(0, toCtx(t)));
}

/** Tiempo dentro del archivo → tiempo de la línea de tiempo. */
export const toTimelineTime = (c: CompositionClip, src: number) => c.start + (src - c.in) / clipSpeed(c);

export interface Composition {
  clips: CompositionClip[];
  /** Pista de audio (música, efectos). */
  audio?: CompositionAudio[]; // ordenados por `start`
  overlays: CompositionOverlay[]; // capas de texto/imagen (las últimas se dibujan encima)
  duration: number;
}

export type SourceResolver = (sourceId: string) => VideoSource | undefined;
/** Cualquier cosa con audio decodificable (un video o un archivo de audio). */
export interface AudioProvider {
  audio: AudioBufferSink | null;
}
export type AudioResolver = (sourceId: string) => AudioProvider | undefined;
export type PlayerListener = (state: { currentTime: number; playing: boolean }) => void;


/** Margen para programar el audio antes de que suene (evita cortes al empezar). */
const AUDIO_LEAD = 0.08;
/** Cuánto audio se programa por adelantado. */
const AUDIO_AHEAD = 1.5;
/** Trozos en que se procesa el audio con efectos: el primero corto, para empezar a tiempo. */
const FX_FIRST = 0.1;
const FX_CHUNK = 0.25;
/** Al ajustar el sonido mientras suena: cada cuánto se aplica y cuándo entra el cambio. */
const RETUNE_DELAY = 120;
const RETUNE_LEAD = 0.15;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * La vista previa dibuja como máximo ~30 cuadros por segundo: en videos de 60 fps se salta uno
 * de cada dos. Convertir cada cuadro a imagen es lo más caro de la reproducción y, en una
 * pantalla de celular, 30 fps se ven bien. La exportación no se ve afectada.
 */
const PREVIEW_MIN_FRAME_MS = 25; // 60 fps → ~30; los videos de 30 fps no pierden cuadros

/**
 * Lado mayor de la copia en pausa del cuadro de una capa de video. La capa suele ocupar una
 * parte de la pantalla: una copia chica alcanza y ahorra memoria (importante en iPhone).
 */
const OVERLAY_COPY_MAX = 640;

/** Resumen de lo que suena de las capas de video (para saber si hay que reprogramar el audio). */
const videoSound = (overlays: CompositionOverlay[]): string =>
  overlays
    .map((o) => (o.kind === 'video' && o.volume > 0 ? `${o.videoId}:${o.start}:${o.in}:${o.duration}:${o.speed ?? 1}:${o.keepPitch ?? true}:${o.volume}` : ''))
    .join('|');

const visibleVideos = (overlays: CompositionOverlay[], t: number): VideoOverlay[] =>
  overlaysAt(overlays, t).filter((o): o is VideoOverlay => o.kind === 'video');

/**
 * Reproduce una composición de varios clips en secuencia, con video y audio.
 * Traduce el tiempo de la línea de tiempo al tiempo de cada archivo. El audio se programa con
 * Web Audio y su reloj manda: el video se sincroniza con él (si no hay audio disponible, con
 * el reloj normal). No depende de React.
 */
export class TimelinePlayer {
  private comp: Composition = { clips: [], overlays: [], duration: 0 };
  private showingClip = false; // si el lienzo base tiene un cuadro de video
  /** Clip fijo ya dibujado en la base: no se vuelve a dibujar mientras siga a la vista. */
  private shownStill: CompositionClip | null = null;
  private lastDrawAt = 0; // performance.now() del último cuadro dibujado al reproducir
  private playing = false;
  private time = 0;
  private wallStart = 0;
  private timeStart = 0;
  private rafId = 0;

  /** Un lector de cuadros por clip visible (dos durante una transición). */
  private readonly streams = new Map<string, FrameStream>();
  /** Un lector por capa de video visible durante la reproducción. */
  private readonly overlayStreams = new Map<string, FrameStream>();
  /**
   * Capa dividida: el lector de la parte que terminó, por id de la que sigue. Presta su último
   * cuadro hasta que el lector nuevo entrega el primero; sin esto la capa parpadea en el corte.
   */
  private readonly heldStreams = new Map<string, FrameStream>();
  /** Cuadro en pausa de cada capa de video visible (copiado a un lienzo chico). */
  private readonly overlayCopies = new Map<string, { canvas: HTMLCanvasElement; key: string }>();
  private pausedCopy: HTMLCanvasElement | null = null;
  private generation = 0; // invalida dibujos viejos tras un seek
  private seeking = false;
  private seekTarget: number | null = null;
  private resumeAfterSeek = false;
  private readonly listeners = new Set<PlayerListener>();

  // Audio
  private audioCtx: AudioContext | null = null;
  private useAudioClock = false;
  private ctxStart = 0;
  private audioSession = 0;
  private retuneTimer = 0;
  private readonly audioNodes = new Set<AudioBufferSourceNode>();
  /** Volumen de cada trozo que suena: se desconectan al pausar para no acumularlos. */
  private readonly audioGains = new Set<GainNode>();

  constructor(
    private readonly renderer: Renderer2D,
    private readonly resolve: SourceResolver,
    private readonly resolveAudio: AudioResolver = resolve,
  ) {
    // Al reproducir, el cuadro decodificado de la capa; en pausa (o mientras abre), su copia.
    renderer.setVideoFrames(
      (id) => this.overlayStreams.get(id)?.current ?? this.heldStreams.get(id)?.current ?? this.overlayCopies.get(id)?.canvas,
    );
  }

  get duration(): number {
    return this.comp.duration;
  }

  get currentTime(): number {
    return this.time;
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  onChange(listener: PlayerListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Cambia los clips (al editar). Mantiene la posición y redibuja; si estaba reproduciendo, sigue. */
  /**
   * Cambia solo las capas (texto/imagen): redibuja la composición sin volver a decodificar el
   * video. Se usa mientras se mueve o edita una capa.
   */
  /** Cambió la pista de audio: el video sigue igual. Si suena, solo se reprograma el sonido. */
  setAudioTrack(audio: CompositionAudio[], duration: number): void {
    this.comp = { ...this.comp, audio, duration };
    // Al mover un deslizador llegan muchos cambios seguidos: se aplica cada tanto.
    if (this.playing) this.retuneTimer ||= window.setTimeout(() => this.retune(), RETUNE_DELAY);
  }

  /** Cambia el sonido sin parar: lo anterior suena hasta el instante en que entra lo nuevo. */
  private retune(): void {
    this.retuneTimer = 0;
    const ctx = this.audioCtx;
    if (!this.playing || !ctx || !this.useAudioClock) return;
    const at = Math.max(ctx.currentTime + RETUNE_LEAD, this.ctxStart);
    const oldGains = [...this.audioGains];
    this.audioGains.clear();
    for (const node of this.audioNodes) node.stop(at);
    window.setTimeout(() => oldGains.forEach((g) => g.disconnect()), (at - ctx.currentTime + 0.1) * 1000);
    void this.pumpAudio(++this.audioSession, ctx, this.timeStart + (at - this.ctxStart));
  }

  setOverlays(overlays: CompositionOverlay[], duration: number): void {
    const soundBefore = videoSound(this.comp.overlays);
    this.comp = { ...this.comp, overlays, duration };
    // Cambió el sonido de una capa de video (volumen, tiempo) mientras suena: se reprograma.
    if (this.playing && videoSound(overlays) !== soundBefore) {
      this.stopLoop();
      this.startLoop();
    }
    this.renderer.setOverlays(overlaysAt(overlays, this.time), this.time);
    // En pausa, una capa de video que ahora debe mostrar otro cuadro (se movió en el tiempo o se
    // recortó, o recién se agregó): se vuelve a dibujar el instante actual.
    if (!this.playing && !this.seeking) {
      const stale = visibleVideos(overlays, this.time).some(
        (o) => this.overlayCopies.get(o.id)?.key !== this.copyKey(o, this.time),
      );
      if (stale) void this.seek(this.time);
    }
  }

  /** Los archivos cambiaron (por ejemplo, ya está lista una copia liviana): se vuelven a abrir. */
  refreshSources(): void {
    // Las copias en pausa de las capas de video se vuelven a sacar de la fuente nueva.
    for (const copy of this.overlayCopies.values()) copy.canvas.width = copy.canvas.height = 0;
    this.overlayCopies.clear();
    if (this.playing) {
      this.stopLoop();
      this.startLoop();
    } else {
      void this.seek(this.time);
    }
  }

  setComposition(comp: Composition): void {
    this.comp = comp;
    void this.seek(Math.min(this.time, comp.duration));
  }

  /**
   * Reproduce. Debe llamarse desde un toque o clic: los navegadores (sobre todo iPhone) solo
   * permiten activar el audio en respuesta a una acción del usuario.
   */
  async play(): Promise<void> {
    if (this.playing || this.comp.duration <= 0) return;
    const ctx = this.ensureAudio();
    if (ctx && ctx.state !== 'running') {
      await Promise.race([ctx.resume().catch(() => {}), sleep(300)]);
      if (this.playing) return;
    }
    if (this.time >= this.comp.duration - 0.01) this.time = 0;
    this.startLoop();
  }

  pause(): void {
    if (!this.playing) return;
    this.stopLoop();
    // Durante la reproducción se dibujó directo en pantalla: se vuelve a dibujar el cuadro
    // actual en la base para poder mover o editar capas sin decodificar de nuevo.
    void this.seek(this.time);
  }

  /** Cambia la resolución de la vista previa (por ejemplo, al cambiar el tamaño de la ventana). */
  setResolution(width: number, height: number): void {
    if (width === this.renderer.width && height === this.renderer.height) return;
    this.renderer.setResolution(width, height);
    void this.seek(this.time);
  }

  /** Cambia cómo entra el video en el lienzo (con bandas o llenándolo). */
  setFit(fit: VideoFit): void {
    if (fit === this.renderer.fit) return;
    this.renderer.fit = fit;
    void this.seek(this.time);
  }

  toggle(): void {
    if (this.playing) this.pause();
    else void this.play();
  }

  /**
   * Muestra el frame en `time`. Si estaba reproduciendo, continúa desde ahí.
   *
   * Los saltos se agrupan: al deslizar la línea de tiempo llegan decenas por segundo, y
   * decodificar cada uno (hasta el fotograma clave anterior) se acumula y deja el editor lento.
   * Mientras se decodifica un salto, los siguientes solo actualizan el destino, y al terminar
   * se dibuja únicamente el más reciente.
   */
  async seek(time: number): Promise<void> {
    if (this.playing) this.resumeAfterSeek = true;
    this.stopLoop();
    this.time = Math.max(0, Math.min(time, this.comp.duration));
    this.seekTarget = this.time;
    this.emit();
    if (this.seeking) return; // el bucle en curso dibujará el destino más nuevo

    this.seeking = true;
    try {
      while (this.seekTarget !== null) {
        const target = this.seekTarget;
        this.seekTarget = null;
        const gen = ++this.generation;
        await this.drawAt(target, gen);
      }
    } finally {
      this.seeking = false;
    }
    if (this.resumeAfterSeek && !this.playing) {
      this.resumeAfterSeek = false;
      this.startLoop();
    }
    this.resumeAfterSeek = false;
  }

  /**
   * Dibuja el frame en `time` sin mover el cursor (por ejemplo, para mostrar el borde que se
   * está recortando). Llamar a seek(currentTime) para volver al frame del cursor.
   */
  async previewFrame(time: number): Promise<void> {
    this.stopLoop();
    const gen = ++this.generation;
    await this.drawAt(Math.max(0, Math.min(time, this.comp.duration)), gen);
  }

  dispose(): void {
    this.stopLoop();
    this.generation++;
    this.seekTarget = null; // un salto en curso no debe dibujar en un lienzo ya liberado
    this.listeners.clear();
    // Lienzos propios: se liberan ya (Safari tarda en soltar la memoria de los lienzos).
    for (const copy of this.overlayCopies.values()) copy.canvas.width = copy.canvas.height = 0;
    this.overlayCopies.clear();
    if (this.pausedCopy) this.pausedCopy.width = this.pausedCopy.height = 0;
    this.pausedCopy = null;
    void this.audioCtx?.close();
    this.audioCtx = null;
  }

  // --- interno -------------------------------------------------------------------------------

  private async drawAt(t: number, gen: number): Promise<void> {
    await this.drawOverlayVideos(t);
    if (gen !== this.generation) return;
    this.renderer.setOverlays(overlaysAt(this.comp.overlays, t), t);
    const hit = activeAt(this.comp, t);
    if (!hit) {
      this.showingClip = false;
      this.renderer.clear();
      return;
    }
    const grab = async (clip: CompositionClip, time: number): Promise<Layer | null> => {
      if (clip.still) return this.stillLayer(clip);
      const frame = await this.resolve(clip.sourceId)?.frameAt(time);
      return frame ? { frame, filter: clip.filter, fit: clip.fit } : null;
    };
    // De a uno: el CanvasSink reutiliza pocos lienzos (poolSize), así cada uno se dibuja antes
    // de pedir el siguiente.
    if (hit.prev) {
      const a = await grab(hit.prev, hit.prevTime!);
      if (gen !== this.generation) return;
      // Una imagen es propia del proyecto (no se reutiliza): no hace falta copiarla.
      const copy = a && !hit.prev.still ? this.copyLayer(a) : a;
      const b = await grab(hit.main, hit.mainTime);
      if (gen !== this.generation) return;
      if (copy && b) this.renderer.render({ a: copy, b, transition: hit.transition, progress: hit.progress });
      else if (b ?? copy) this.renderer.render({ a: (b ?? copy)! });
    } else {
      const a = await grab(hit.main, hit.mainTime);
      if (gen !== this.generation) return; // llegó otro seek mientras tanto
      if (a) this.renderer.render({ a });
      else if (hit.main.still) this.renderer.clear(); // la imagen todavía carga, o falta
    }
    this.showingClip = true;
  }

  private copyKey(o: VideoOverlay, t: number): string {
    return `${o.videoId}@${videoOverlayTime(o, t).toFixed(3)}`;
  }

  /**
   * En pausa: copia el cuadro de cada capa de video visible a un lienzo chico propio (el del
   * CanvasSink se reutiliza en el próximo pedido). Las capas que ya no se ven liberan su copia.
   */
  private async drawOverlayVideos(t: number): Promise<void> {
    const visible = visibleVideos(this.comp.overlays, t);
    for (const [id, copy] of this.overlayCopies) {
      if (!visible.some((o) => o.id === id)) {
        copy.canvas.width = copy.canvas.height = 0;
        this.overlayCopies.delete(id);
      }
    }
    for (const o of visible) {
      const key = this.copyKey(o, t);
      if (this.overlayCopies.get(o.id)?.key === key) continue;
      const src = await this.resolve(o.videoId)?.frameAt(videoOverlayTime(o, t));
      if (!src?.width) continue;
      const k = Math.min(1, OVERLAY_COPY_MAX / Math.max(src.width, src.height));
      let copy = this.overlayCopies.get(o.id);
      if (!copy) {
        copy = { canvas: document.createElement('canvas'), key };
        this.overlayCopies.set(o.id, copy);
      }
      copy.key = key;
      copy.canvas.width = Math.max(1, Math.round(src.width * k));
      copy.canvas.height = Math.max(1, Math.round(src.height * k));
      copy.canvas.getContext('2d')!.drawImage(src, 0, 0, copy.canvas.width, copy.canvas.height);
    }
  }

  /** Copia el cuadro a un lienzo propio (el del CanvasSink se reutiliza en el próximo pedido). */
  private copyLayer(layer: Layer): Layer {
    const src = layer.frame as HTMLCanvasElement | OffscreenCanvas;
    this.pausedCopy ??= document.createElement('canvas');
    this.pausedCopy.width = Math.max(1, src.width);
    this.pausedCopy.height = Math.max(1, src.height);
    if (src.width && src.height) this.pausedCopy.getContext('2d')!.drawImage(src, 0, 0);
    return { ...layer, frame: this.pausedCopy };
  }

  private stillLayer(clip: CompositionClip): Layer | null {
    const frame = this.renderer.image(clip.sourceId);
    return frame ? { frame, filter: clip.filter, fit: clip.fit } : null;
  }

  private ensureAudio(): AudioContext | null {
    if (!this.audioCtx && typeof AudioContext !== 'undefined') {
      // iPhone: que suene aunque el interruptor de silencio esté activado (Safari 16.4+).
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      if (session) session.type = 'playback';
      this.audioCtx = new AudioContext({ latencyHint: 'playback' });
    }
    return this.audioCtx;
  }

  private startLoop(): void {
    this.playing = true;
    this.generation++;
    this.closeStreams();
    this.shownStill = null;
    this.wallStart = performance.now();
    this.timeStart = this.time;

    const ctx = this.audioCtx;
    this.useAudioClock = ctx?.state === 'running';
    if (ctx && this.useAudioClock) {
      this.ctxStart = ctx.currentTime + AUDIO_LEAD;
      void this.pumpAudio(++this.audioSession, ctx);
    }

    this.emit();
    this.rafId = requestAnimationFrame(this.tick);
  }

  /** Tiempo actual de reproducción según el reloj que manda. */
  private clockTime(): number {
    if (this.useAudioClock && this.audioCtx) {
      return this.timeStart + Math.max(0, this.audioCtx.currentTime - this.ctxStart);
    }
    return this.timeStart + (performance.now() - this.wallStart) / 1000;
  }

  /**
   * Programa el audio de los clips desde la posición actual, con un poco de adelanto.
   * Cada trozo decodificado se recorta a los límites del clip (in/out) y suena con su volumen.
   */
  private async pumpAudio(session: number, ctx: AudioContext, startT = this.timeStart): Promise<void> {
    // Por orden de inicio: así lo próximo en sonar se decodifica primero.
    const items = audioItems(this.comp)
      .filter((it) => itemEnd(it) > startT)
      .sort((a, b) => a.start - b.start);
    // Cada trozo se decodifica en paralelo (la música suena junto con el video).
    await Promise.all(items.map((it) => this.pumpItem(session, ctx, it, startT)));
  }

  private async pumpItem(session: number, ctx: AudioContext, it: AudioItem, startT: number): Promise<void> {
    const sink = this.resolveAudio(it.sourceId)?.audio;
    if (!sink) return;
    // No empezar a decodificar algo que suena mucho más adelante.
    const toCtx = (t: number) => this.ctxStart + (t - this.timeStart);
    while (toCtx(it.start) - ctx.currentTime > AUDIO_AHEAD) {
      await sleep(150);
      if (session !== this.audioSession) return;
    }
    const from = itemToSource(it, Math.max(it.start, startT)); // tiempo en el archivo
    const gain = ctx.createGain();
    scheduleGain(gain.gain, it.gain, startT, toCtx);
    gain.connect(ctx.destination);
    this.audioGains.add(gain);
    if (it.fx) return this.pumpFx(session, ctx, it, new AudioFxReader(sink, it, Math.max(it.start, startT), ctx.sampleRate), toCtx(Math.max(it.start, startT)), gain);

    for await (const { buffer, timestamp } of sink.buffers(from, it.out)) {
      if (session !== this.audioSession) return;

      // Parte del trozo que cae dentro del clip
      let offset = Math.max(0, from - timestamp);
      const end = Math.min(timestamp + buffer.duration, it.out);
      let duration = end - (timestamp + offset);
      // Momento (en el reloj de audio) en que debe sonar
      let when = toCtx(itemToTimeline(it, timestamp + offset));
      const late = ctx.currentTime - when;
      if (late > 0) {
        // offset y duration están en tiempo del archivo (que avanza `speed` veces más rápido)
        offset += late * it.speed;
        duration -= late * it.speed;
        when = ctx.currentTime;
      }
      if (duration <= 0.001) continue;

      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.playbackRate.value = it.speed;
      node.connect(gain);
      node.start(when, offset, duration);
      this.audioNodes.add(node);
      node.onended = () => this.audioNodes.delete(node);

      // No decodificar demasiado por adelantado
      while (when - ctx.currentTime > AUDIO_AHEAD) {
        await sleep(100);
        if (session !== this.audioSession) return;
      }
    }
  }

  /** Igual que `pumpItem`, para el sonido que se procesa (velocidad, tono, ecualizador, voz). */
  private async pumpFx(session: number, ctx: AudioContext, it: AudioItem, reader: AudioFxReader, startAt: number, gain: GainNode): Promise<void> {
    const rate = ctx.sampleRate;
    // Todo calza en muestras enteras: los trozos quedan pegados, sin chasquidos.
    const base = Math.round(startAt * rate);
    const total = Math.round((toCtxEnd(it, this.ctxStart, this.timeStart) - startAt) * rate);
    try {
      while (reader.position < total) {
        const at = reader.position;
        const frames = Math.min(total - at, Math.round((at ? FX_CHUNK : FX_FIRST) * rate));
        const data = await reader.read(frames);
        if (!data || session !== this.audioSession) return;
        const when = (base + at) / rate;
        const late = Math.max(0, ctx.currentTime - when);
        if (late < frames / rate) {
          const buffer = ctx.createBuffer(data.length, frames, rate);
          data.forEach((d, c) => buffer.getChannelData(c).set(d));
          const node = ctx.createBufferSource();
          node.buffer = buffer;
          node.connect(gain);
          node.start(when + late, late);
          this.audioNodes.add(node);
          node.onended = () => this.audioNodes.delete(node);
        }
        while (when - ctx.currentTime > AUDIO_AHEAD) {
          await sleep(100);
          if (session !== this.audioSession) return;
        }
      }
    } finally {
      reader.close();
    }
  }

  private stopAudio(): void {
    this.audioSession++;
    window.clearTimeout(this.retuneTimer);
    this.retuneTimer = 0;
    for (const node of this.audioNodes) {
      try {
        node.stop();
      } catch {
        // ya había terminado
      }
    }
    this.audioNodes.clear();
    for (const gain of this.audioGains) gain.disconnect();
    this.audioGains.clear();
  }

  private stopLoop(): void {
    if (!this.playing) return;
    this.playing = false;
    this.generation++;
    cancelAnimationFrame(this.rafId);
    this.closeStreams();
    this.stopAudio();
    this.emit();
  }

  private tick = (): void => {
    if (!this.playing) return;
    const t = this.clockTime();

    if (t >= this.comp.duration) {
      this.time = this.comp.duration;
      this.stopLoop();
      void this.seek(this.time); // deja el último cuadro también en la base
      return;
    }
    this.time = t;
    this.renderer.setOverlays(overlaysAt(this.comp.overlays, t), t);
    this.advanceOverlayVideos(t);

    const hit = activeAt(this.comp, t);
    if (!hit && this.showingClip) {
      // Pasado el último clip (quedan capas): fondo negro.
      this.showingClip = false;
      this.shownStill = null;
      this.renderer.clear();
    }
    if (hit) {
      // Lectores solo para los videos visibles; al entrar a otro clip se abre uno nuevo.
      const main = hit.main.still ? null : this.stream(hit.main, hit.mainTime);
      const prev = hit.prev && !hit.prev.still ? this.stream(hit.prev, hit.prevTime!) : null;
      for (const [id, st] of this.streams) {
        if (st !== main && st !== prev) {
          st.close();
          this.streams.delete(id);
        }
      }
      let changed = main?.advance(hit.mainTime) ?? false;
      if (prev?.advance(hit.prevTime!)) changed = true;
      // Una imagen se dibuja una sola vez, salvo en una transición (que avanza en cada cuadro).
      if (hit.prev ? hit.main.still || hit.prev.still : hit.main.still && this.shownStill !== hit.main) changed = true;

      const now = performance.now();
      if (changed && now - this.lastDrawAt >= PREVIEW_MIN_FRAME_MS) {
        const scene = this.liveScene(hit, main, prev);
        const still = hit.main.still && !hit.prev ? hit.main : null;
        // Imagen: por la base, así las capas que aparecen o se mueven se redibujan encima de
        // ella (no va a llegar otro cuadro de video que las dibuje).
        if (scene && still) this.renderer.render(scene);
        else if (scene) this.renderer.renderLive(scene);
        else if (still) this.renderer.clear(); // falta la imagen
        if (scene || still) {
          this.shownStill = still;
          this.lastDrawAt = now;
          this.showingClip = true;
        }
      }
    }
    // Capas animadas sobre un cuadro quieto (imagen, video a pocos fps o fondo negro).
    const now = performance.now();
    if (now - this.lastDrawAt >= PREVIEW_MIN_FRAME_MS && this.renderer.presentIfAnimated()) this.lastDrawAt = now;

    this.emit();
    this.rafId = requestAnimationFrame(this.tick);
  };

  private stream(clip: CompositionClip, from: number): FrameStream {
    let st = this.streams.get(clip.id);
    if (!st || st.key !== clip) {
      st?.close();
      const source = this.resolve(clip.sourceId);
      st = new FrameStream(clip, source ? source.samples.samples(from, clip.out) : null, () =>
        this.playing ? toSourceTime(clip, this.clockTime()) : -Infinity,
      );
      this.streams.set(clip.id, st);
    }
    return st;
  }

  /**
   * Reproducción: un lector por capa de video visible. Se dibujan con las capas (están marcadas
   * como animadas, así que se redibujan aunque el video principal no cambie).
   */
  private advanceOverlayVideos(t: number): void {
    const visible = visibleVideos(this.comp.overlays, t);
    // Mover o cambiar el tamaño de la capa no cambia los cuadros: el lector sigue.
    const sameVideo = (o: VideoOverlay, k: VideoOverlay) =>
      o.videoId === k.videoId && o.in === k.in && o.start === k.start && (o.speed ?? 1) === (k.speed ?? 1);
    for (const [id, st] of this.overlayStreams) {
      const ended = st.key as VideoOverlay;
      if (visible.some((o) => o.id === id && sameVideo(o, ended))) continue;
      this.overlayStreams.delete(id);
      const next = visible.find(
        (o) =>
          !this.overlayStreams.has(o.id) &&
          !this.heldStreams.has(o.id) &&
          o.videoId === ended.videoId &&
          Math.abs(o.in - videoOverlayOut(ended)) < 0.05 &&
          Math.abs(o.start - (ended.start + ended.duration)) < 0.05,
      );
      if (next) this.heldStreams.set(next.id, st);
      else st.close();
    }
    for (const o of visible) {
      let st = this.overlayStreams.get(o.id);
      if (!st) {
        const source = this.resolve(o.videoId);
        const from = videoOverlayTime(o, t);
        st = new FrameStream(o, source ? source.samples.samples(from, videoOverlayOut(o)) : null, () =>
          this.playing ? videoOverlayTime(o, this.clockTime()) : -Infinity,
        );
        this.overlayStreams.set(o.id, st);
      }
      st.advance(videoOverlayTime(o, t));
    }
    for (const [id, held] of this.heldStreams) {
      if (this.overlayStreams.has(id) && !this.overlayStreams.get(id)!.current) continue;
      held.close();
      this.heldStreams.delete(id);
    }
  }

  private liveScene(hit: ActiveClips, main: FrameStream | null, prev: FrameStream | null): Scene | null {
    const layer = (clip: CompositionClip | undefined, stream: FrameStream | null): Layer | null => {
      if (clip?.still) return this.stillLayer(clip);
      return clip && stream?.current ? { frame: stream.current, filter: clip.filter, fit: clip.fit } : null;
    };
    const b = layer(hit.main, main);
    const a = layer(hit.prev, prev);
    if (a && b) return { a, b, transition: hit.transition, progress: hit.progress };
    // Mientras el clip que entra decodifica su primer cuadro, se sigue viendo el que sale.
    const only = b ?? a;
    return only ? { a: only } : null;
  }

  private closeStreams(): void {
    for (const st of this.streams.values()) st.close();
    this.streams.clear();
    for (const st of this.overlayStreams.values()) st.close();
    this.overlayStreams.clear();
    for (const st of this.heldStreams.values()) st.close();
    this.heldStreams.clear();
  }

  private emit(): void {
    const state = { currentTime: this.time, playing: this.playing };
    this.listeners.forEach((listener) => listener(state));
  }
}

/**
 * Lee los cuadros de un clip durante la reproducción. Guarda el cuadro que se ve (`current`)
 * y pide el siguiente por adelantado. Si el decodificador va atrasado (video de 60 fps, celular
 * lento), descarta los cuadros cuyo momento ya pasó en vez de mostrarlos todos: así el video
 * sigue al reloj (y al audio) en lugar de quedarse en cámara lenta.
 */
class FrameStream {
  current: VideoSample | null = null;
  private next: VideoSample | null = null;
  private fetching = false;
  private closed = false;
  private failed = false;

  constructor(
    /** Lo que se está leyendo (un clip o una capa de video): si cambia, se abre otro lector. */
    readonly key: object,
    private readonly it: AsyncGenerator<VideoSample, void, unknown> | null,
    private readonly sourceNow: () => number,
  ) {}

  /** Avanza al cuadro de `time` (tiempo del archivo). Devuelve true si cambió el cuadro. */
  advance(time: number): boolean {
    let changed = false;
    if (this.next && (this.next.timestamp <= time || !this.current)) {
      this.current?.close();
      this.current = this.next;
      this.next = null;
      changed = true;
    }
    if (!this.next) this.fetch();
    return changed;
  }

  private fetch(): void {
    const it = this.it;
    if (this.fetching || this.closed || this.failed || !it) return;
    this.fetching = true;
    void (async () => {
      let dropped = 0;
      try {
        for (;;) {
          const result = await it.next();
          if (this.closed) {
            if (!result.done) result.value.close();
            return;
          }
          if (result.done) break;
          const sample = result.value;
          // Atrasado: se descarta sin dibujarlo. Si el equipo ni siquiera alcanza a decodificar
          // a velocidad real, cada tanto se muestra uno igual para que la imagen no se congele.
          if (this.current && sample.timestamp + sample.duration <= this.sourceNow() && dropped < 12) {
            sample.close();
            dropped++;
            continue;
          }
          this.next = sample;
          break;
        }
      } catch (err) {
        // El decodificador falló (archivo dañado, memoria): el clip se queda en su último
        // cuadro en vez de dejar un error sin atender que corte la reproducción.
        console.warn('No se pudo leer un cuadro del video', err);
        this.failed = true;
      } finally {
        this.fetching = false;
      }
    })();
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.current?.close();
    this.next?.close();
    this.current = this.next = null;
    void this.it?.return();
  }
}
