// SPDX-License-Identifier: GPL-3.0-or-later
import type { WrappedCanvas } from 'mediabunny';
import type { VideoSource } from '../decode/VideoSource';
import type { Renderer2D } from '../render/Renderer2D';

export type PlayerListener = (state: { currentTime: number; playing: boolean }) => void;

/**
 * Reproductor: sincroniza los frames decodificados con el reloj real usando requestAnimationFrame.
 * No depende de React; la UI solo se suscribe con onChange().
 */
export class Player {
  private playing = false;
  private time = 0;
  private wallStart = 0;
  private timeStart = 0;
  private rafId = 0;

  private iterator: AsyncGenerator<WrappedCanvas, void, unknown> | null = null;
  private nextFrame: WrappedCanvas | null = null;
  private fetching = false;
  private generation = 0; // invalida resultados viejos tras seek/pause
  private listeners = new Set<PlayerListener>();

  constructor(
    private readonly source: VideoSource,
    private readonly renderer: Renderer2D,
  ) {
    renderer.setResolution(source.info.width, source.info.height);
  }

  get duration(): number {
    return this.source.info.duration;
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

  async play(): Promise<void> {
    if (this.playing) return;
    if (this.time >= this.duration) this.time = 0;
    this.playing = true;
    this.generation++;
    await this.resetIterator(this.time);
    this.wallStart = performance.now();
    this.timeStart = this.time;
    this.emit();
    this.rafId = requestAnimationFrame(this.tick);
  }

  pause(): void {
    if (!this.playing) return;
    this.playing = false;
    this.generation++;
    cancelAnimationFrame(this.rafId);
    void this.closeIterator();
    this.emit();
  }

  toggle(): void {
    if (this.playing) this.pause();
    else void this.play();
  }

  /** Muestra el frame en `time`. Si estaba reproduciendo, continúa desde ahí. */
  async seek(time: number): Promise<void> {
    const wasPlaying = this.playing;
    this.pause();
    this.time = Math.max(0, Math.min(time, this.duration));
    const gen = ++this.generation;
    this.emit();

    const frame = await this.source.sink.getCanvas(this.time);
    if (gen !== this.generation) return; // llegó otro seek mientras tanto
    if (frame) this.renderer.drawFrame(frame.canvas);
    if (wasPlaying) await this.play();
  }

  dispose(): void {
    this.pause();
    this.listeners.clear();
  }

  private tick = (): void => {
    if (!this.playing) return;
    this.time = this.timeStart + (performance.now() - this.wallStart) / 1000;

    if (this.time >= this.duration) {
      this.time = this.duration;
      this.pause();
      return;
    }

    // Dibuja el frame pendiente cuando llega su momento y pide el siguiente.
    if (this.nextFrame && this.nextFrame.timestamp <= this.time) {
      this.renderer.drawFrame(this.nextFrame.canvas);
      this.nextFrame = null;
    }
    if (!this.nextFrame) this.fetchNext();

    this.emit();
    this.rafId = requestAnimationFrame(this.tick);
  };

  private fetchNext(): void {
    if (this.fetching || !this.iterator) return;
    this.fetching = true;
    const gen = this.generation;
    void this.iterator.next().then((result) => {
      this.fetching = false;
      if (gen !== this.generation) return;
      this.nextFrame = result.done ? null : result.value;
    });
  }

  private async resetIterator(from: number): Promise<void> {
    await this.closeIterator();
    this.iterator = this.source.sink.canvases(from);
    const first = await this.iterator.next();
    if (!first.done) this.renderer.drawFrame(first.value.canvas);
  }

  private async closeIterator(): Promise<void> {
    const it = this.iterator;
    this.iterator = null;
    this.nextFrame = null;
    this.fetching = false;
    await it?.return();
  }

  private emit(): void {
    const state = { currentTime: this.time, playing: this.playing };
    this.listeners.forEach((l) => l(state));
  }
}
