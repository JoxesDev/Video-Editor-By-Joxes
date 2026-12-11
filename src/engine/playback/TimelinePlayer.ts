// SPDX-License-Identifier: GPL-3.0-or-later
import type { VideoSample } from 'mediabunny';
import type { VideoSource } from '../decode/VideoSource';
import type { Renderer2D } from '../render/Renderer2D';
import { overlaysAt, type CompositionOverlay } from '../render/overlays';
import type { FilterSettings } from '../render/filters';

/** Un clip ya ubicado en la línea de tiempo. Todos los tiempos en segundos. */
export interface CompositionClip {
  id: string;
  sourceId: string;
  start: number; // posición en la línea de tiempo
  in: number; // inicio dentro del archivo original
  out: number; // fin dentro del archivo original
  volume: number; // 1 = original, 0 = silencio, hasta 2
  speed?: number; // 1 = normal, 0.5 = cámara lenta, 2 = el doble de rápido
  filter?: FilterSettings | null;
}

/** Velocidad del clip (1 si no tiene). */
export const clipSpeed = (c: CompositionClip) => c.speed ?? 1;
/** Cuánto dura el clip en la línea de tiempo. */
export const clipLength = (c: CompositionClip) => (c.out - c.in) / clipSpeed(c);
/** Tiempo de la línea de tiempo → tiempo dentro del archivo. */
export const toSourceTime = (c: CompositionClip, t: number) => c.in + (t - c.start) * clipSpeed(c);
/** Tiempo dentro del archivo → tiempo de la línea de tiempo. */
export const toTimelineTime = (c: CompositionClip, src: number) => c.start + (src - c.in) / clipSpeed(c);

export interface Composition {
  clips: CompositionClip[]; // ordenados por `start`
  overlays: CompositionOverlay[]; // capas de texto/imagen (las últimas se dibujan encima)
  duration: number;
}

export type SourceResolver = (sourceId: string) => VideoSource | undefined;
export type PlayerListener = (state: { currentTime: number; playing: boolean }) => void;

interface ClipHit {
  clip: CompositionClip;
  sourceTime: number;
}

/** Margen para programar el audio antes de que suene (evita cortes al empezar). */
const AUDIO_LEAD = 0.08;
/** Cuánto audio se programa por adelantado. */
const AUDIO_AHEAD = 1.5;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * La vista previa dibuja como máximo ~30 cuadros por segundo: en videos de 60 fps se salta uno
 * de cada dos. Convertir cada cuadro a imagen es lo más caro de la reproducción y, en una
 * pantalla de celular, 30 fps se ven bien. La exportación no se ve afectada.
 */
const PREVIEW_MIN_FRAME_MS = 25; // 60 fps → ~30; los videos de 30 fps no pierden cuadros

/**
 * Reproduce una composición de varios clips en secuencia, con video y audio.
 * Traduce el tiempo de la línea de tiempo al tiempo de cada archivo. El audio se programa con
 * Web Audio y su reloj manda: el video se sincroniza con él (si no hay audio disponible, con
 * el reloj normal). No depende de React.
 */
export class TimelinePlayer {
  private comp: Composition = { clips: [], overlays: [], duration: 0 };
  private showingClip = false; // si el lienzo base tiene un cuadro de video
  private lastDrawAt = 0; // performance.now() del último cuadro dibujado al reproducir
  private playing = false;
  private time = 0;
  private wallStart = 0;
  private timeStart = 0;
  private rafId = 0;

  private iterator: AsyncGenerator<VideoSample, void, unknown> | null = null;
  private iteratorClip: CompositionClip | null = null;
  private nextFrame: VideoSample | null = null;
  private fetching = false;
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
  private readonly audioNodes = new Set<AudioBufferSourceNode>();

  constructor(
    private readonly renderer: Renderer2D,
    private readonly resolve: SourceResolver,
  ) {}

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
  setOverlays(overlays: CompositionOverlay[], duration: number): void {
    this.comp = { ...this.comp, overlays, duration };
    this.renderer.setOverlays(overlaysAt(overlays, this.time));
  }

  /** Los archivos cambiaron (por ejemplo, ya está lista una copia liviana): se vuelven a abrir. */
  refreshSources(): void {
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
    this.listeners.clear();
    void this.audioCtx?.close();
    this.audioCtx = null;
  }

  // --- interno -------------------------------------------------------------------------------

  private clipAt(t: number): ClipHit | null {
    const { clips } = this.comp;
    for (const clip of clips) {
      const end = clip.start + clipLength(clip);
      if (t >= clip.start && t < end) return { clip, sourceTime: toSourceTime(clip, t) };
    }
    // Justo al final: mostrar el último frame del último clip.
    const last = clips.at(-1);
    if (last && t >= this.comp.duration) return { clip: last, sourceTime: last.out - 0.001 };
    return null;
  }

  private async drawAt(t: number, gen: number): Promise<void> {
    this.renderer.setOverlays(overlaysAt(this.comp.overlays, t));
    const hit = this.clipAt(t);
    if (!hit) {
      this.showingClip = false;
      this.renderer.clear();
      return;
    }
    const source = this.resolve(hit.clip.sourceId);
    if (!source) return;
    const frame = await source.sink.getCanvas(hit.sourceTime);
    if (gen !== this.generation) return; // llegó otro seek mientras tanto
    this.renderer.setFilter(hit.clip.filter);
    if (frame) this.renderer.drawFrame(frame.canvas);
    this.showingClip = true;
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
    this.closeIterator();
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
  private async pumpAudio(session: number, ctx: AudioContext): Promise<void> {
    const startT = this.timeStart;
    for (const clip of this.comp.clips) {
      const clipEnd = clip.start + clipLength(clip);
      if (clipEnd <= startT || clip.volume <= 0) continue;
      const speed = clipSpeed(clip);
      const sink = this.resolve(clip.sourceId)?.audio;
      if (!sink) continue;

      const from = toSourceTime(clip, Math.max(clip.start, startT)); // tiempo en el archivo
      const gain = ctx.createGain();
      gain.gain.value = clip.volume;
      gain.connect(ctx.destination);

      for await (const { buffer, timestamp } of sink.buffers(from, clip.out)) {
        if (session !== this.audioSession) return;

        // Parte del trozo que cae dentro del clip
        let offset = Math.max(0, from - timestamp);
        const end = Math.min(timestamp + buffer.duration, clip.out);
        let duration = end - (timestamp + offset);
        // Momento (en el reloj de audio) en que debe sonar
        let when = this.ctxStart + (toTimelineTime(clip, timestamp + offset) - startT);
        const late = ctx.currentTime - when;
        if (late > 0) {
          // offset y duration están en tiempo del archivo (que avanza `speed` veces más rápido)
          offset += late * speed;
          duration -= late * speed;
          when = ctx.currentTime;
        }
        if (duration <= 0.001) continue;

        const node = ctx.createBufferSource();
        node.buffer = buffer;
        node.playbackRate.value = speed;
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
  }

  private stopAudio(): void {
    this.audioSession++;
    for (const node of this.audioNodes) {
      try {
        node.stop();
      } catch {
        // ya había terminado
      }
    }
    this.audioNodes.clear();
  }

  private stopLoop(): void {
    if (!this.playing) return;
    this.playing = false;
    this.generation++;
    cancelAnimationFrame(this.rafId);
    this.closeIterator();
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
    this.renderer.setOverlays(overlaysAt(this.comp.overlays, t));

    const hit = this.clipAt(t);
    if (!hit && this.showingClip) {
      // Pasado el último clip (quedan capas): fondo negro.
      this.showingClip = false;
      this.renderer.clear();
    }
    if (hit) {
      // Al entrar a otro clip, se abre un iterador nuevo desde el punto correspondiente.
      if (this.iteratorClip?.id !== hit.clip.id) this.openIterator(hit.clip, hit.sourceTime);

      if (this.nextFrame && this.nextFrame.timestamp <= hit.sourceTime) {
        const now = performance.now();
        if (now - this.lastDrawAt >= PREVIEW_MIN_FRAME_MS) {
          this.renderer.setFilter(hit.clip.filter);
          this.renderer.drawSampleLive(this.nextFrame);
          this.lastDrawAt = now;
        }
        this.showingClip = true;
        this.nextFrame.close();
        this.nextFrame = null;
      }
      if (!this.nextFrame) this.fetchNext();
    }

    this.emit();
    this.rafId = requestAnimationFrame(this.tick);
  };

  private openIterator(clip: CompositionClip, from: number): void {
    this.closeIterator();
    const source = this.resolve(clip.sourceId);
    if (!source) return;
    this.iteratorClip = clip;
    this.iterator = source.samples.samples(from, clip.out);
  }

  /**
   * Pide el siguiente cuadro. Si el decodificador va atrasado (video de 60 fps, celular lento,
   * pantalla a 30 Hz), descarta los cuadros cuyo momento ya pasó en vez de mostrarlos todos:
   * así el video sigue al reloj (y al audio) en lugar de quedarse en cámara lenta.
   */
  private fetchNext(): void {
    const it = this.iterator;
    const clip = this.iteratorClip;
    if (this.fetching || !it || !clip) return;
    this.fetching = true;
    void (async () => {
      let dropped = 0;
      for (;;) {
        const result = await it.next();
        if (it !== this.iterator) {
          if (!result.done) result.value.close(); // el iterador cambió (otro clip o seek)
          return;
        }
        if (result.done) {
          this.nextFrame = null;
          break;
        }
        const sample = result.value;
        const now = toSourceTime(clip, this.clockTime()); // tiempo actual en el archivo
        // Atrasado: se descarta sin dibujarlo. Si el equipo ni siquiera alcanza a decodificar a
        // velocidad real, cada tanto se muestra uno igual para que la imagen no se congele.
        if (this.playing && sample.timestamp + sample.duration <= now && dropped < 12) {
          sample.close();
          dropped++;
          continue;
        }
        this.nextFrame = sample;
        break;
      }
      this.fetching = false;
    })();
  }

  private closeIterator(): void {
    const it = this.iterator;
    this.iterator = null;
    this.iteratorClip = null;
    this.nextFrame?.close();
    this.nextFrame = null;
    this.fetching = false;
    void it?.return();
  }

  private emit(): void {
    const state = { currentTime: this.time, playing: this.playing };
    this.listeners.forEach((listener) => listener(state));
  }
}
