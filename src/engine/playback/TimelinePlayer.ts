// SPDX-License-Identifier: GPL-3.0-or-later
import type { WrappedCanvas } from 'mediabunny';
import type { VideoSource } from '../decode/VideoSource';
import type { Renderer2D } from '../render/Renderer2D';

/** Un clip ya ubicado en la línea de tiempo. Todos los tiempos en segundos. */
export interface CompositionClip {
  id: string;
  sourceId: string;
  start: number; // posición en la línea de tiempo
  in: number; // inicio dentro del archivo original
  out: number; // fin dentro del archivo original
}

export interface Composition {
  clips: CompositionClip[]; // ordenados por `start`
  duration: number;
}

export type SourceResolver = (sourceId: string) => VideoSource | undefined;
export type PlayerListener = (state: { currentTime: number; playing: boolean }) => void;

interface ClipHit {
  clip: CompositionClip;
  sourceTime: number;
}

/**
 * Reproduce una composición de varios clips en secuencia.
 * Traduce el tiempo de la línea de tiempo al tiempo de cada archivo y sincroniza los frames
 * con el reloj real usando requestAnimationFrame. No depende de React.
 */
export class TimelinePlayer {
  private comp: Composition = { clips: [], duration: 0 };
  private playing = false;
  private time = 0;
  private wallStart = 0;
  private timeStart = 0;
  private rafId = 0;

  private iterator: AsyncGenerator<WrappedCanvas, void, unknown> | null = null;
  private iteratorClip: CompositionClip | null = null;
  private nextFrame: WrappedCanvas | null = null;
  private fetching = false;
  private generation = 0; // invalida dibujos viejos tras un seek
  private readonly listeners = new Set<PlayerListener>();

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
  setComposition(comp: Composition): void {
    this.comp = comp;
    void this.seek(Math.min(this.time, comp.duration));
  }

  play(): void {
    if (this.playing || this.comp.clips.length === 0) return;
    if (this.time >= this.comp.duration - 0.01) this.time = 0;
    this.startLoop();
  }

  pause(): void {
    this.stopLoop();
  }

  toggle(): void {
    if (this.playing) this.pause();
    else this.play();
  }

  /** Muestra el frame en `time`. Si estaba reproduciendo, continúa desde ahí. */
  async seek(time: number): Promise<void> {
    const resume = this.playing;
    this.stopLoop();
    this.time = Math.max(0, Math.min(time, this.comp.duration));
    const gen = ++this.generation;
    this.emit();
    await this.drawAt(this.time, gen);
    if (resume && gen === this.generation) this.startLoop();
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
  }

  // --- interno -------------------------------------------------------------------------------

  private clipAt(t: number): ClipHit | null {
    const { clips } = this.comp;
    for (const clip of clips) {
      const end = clip.start + (clip.out - clip.in);
      if (t >= clip.start && t < end) return { clip, sourceTime: clip.in + (t - clip.start) };
    }
    // Justo al final: mostrar el último frame del último clip.
    const last = clips.at(-1);
    if (last && t >= this.comp.duration) return { clip: last, sourceTime: last.out - 0.001 };
    return null;
  }

  private async drawAt(t: number, gen: number): Promise<void> {
    const hit = this.clipAt(t);
    if (!hit) {
      this.renderer.clear();
      return;
    }
    const source = this.resolve(hit.clip.sourceId);
    if (!source) return;
    const frame = await source.sink.getCanvas(hit.sourceTime);
    if (gen !== this.generation) return; // llegó otro seek mientras tanto
    if (frame) this.renderer.drawFrame(frame.canvas);
  }

  private startLoop(): void {
    this.playing = true;
    this.generation++;
    this.closeIterator();
    this.wallStart = performance.now();
    this.timeStart = this.time;
    this.emit();
    this.rafId = requestAnimationFrame(this.tick);
  }

  private stopLoop(): void {
    if (!this.playing) return;
    this.playing = false;
    this.generation++;
    cancelAnimationFrame(this.rafId);
    this.closeIterator();
    this.emit();
  }

  private tick = (): void => {
    if (!this.playing) return;
    const t = this.timeStart + (performance.now() - this.wallStart) / 1000;

    if (t >= this.comp.duration) {
      this.time = this.comp.duration;
      this.stopLoop();
      return;
    }
    this.time = t;

    const hit = this.clipAt(t);
    if (hit) {
      // Al entrar a otro clip, se abre un iterador nuevo desde el punto correspondiente.
      if (this.iteratorClip?.id !== hit.clip.id) this.openIterator(hit.clip, hit.sourceTime);

      if (this.nextFrame && this.nextFrame.timestamp <= hit.sourceTime) {
        this.renderer.drawFrame(this.nextFrame.canvas);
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
    this.iterator = source.sink.canvases(from, clip.out);
  }

  private fetchNext(): void {
    const it = this.iterator;
    if (this.fetching || !it) return;
    this.fetching = true;
    void it.next().then((result) => {
      if (it !== this.iterator) return; // el iterador cambió (otro clip o seek)
      this.fetching = false;
      this.nextFrame = result.done ? null : result.value;
    });
  }

  private closeIterator(): void {
    const it = this.iterator;
    this.iterator = null;
    this.iteratorClip = null;
    this.nextFrame = null;
    this.fetching = false;
    void it?.return();
  }

  private emit(): void {
    const state = { currentTime: this.time, playing: this.playing };
    this.listeners.forEach((listener) => listener(state));
  }
}
