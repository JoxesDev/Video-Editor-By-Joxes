// SPDX-License-Identifier: GPL-3.0-or-later
import type { VideoSample } from 'mediabunny';
import { drawOverlay, type CompositionOverlay, type ImageResolver } from './overlays';
import { FilterPass, isNeutralFilter, type FilterSettings } from './filters';

type Drawable = HTMLCanvasElement | OffscreenCanvas;

/**
 * Compositor con Canvas 2D.
 *
 * Modo normal (vista previa): el cuadro de video se dibuja en un lienzo base (sin capas) y
 * `present()` combina la base con las capas de texto/imagen en el canvas visible. Así, mover o
 * editar una capa solo redibuja la composición, sin volver a decodificar el video.
 *
 * Modo directo (exportación): cada cuadro se dibuja desde cero, así que no hace falta la base;
 * se dibuja directo en el lienzo de salida y se ahorra una copia completa por cuadro.
 */
export class Renderer2D {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly base: HTMLCanvasElement;
  private readonly baseCtx: CanvasRenderingContext2D;
  private overlays: CompositionOverlay[] = [];
  /** El lienzo visible se está dibujando directo (reproducción): la base no está al día. */
  private live = false;
  /** Filtro de color del clip que se está dibujando (null = sin filtro). */
  private filter: FilterSettings | null = null;
  private filterPass: FilterPass | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly getImage?: ImageResolver,
    private readonly direct = false,
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D no disponible.');
    this.ctx = ctx;
    if (direct) {
      this.base = canvas;
      this.baseCtx = ctx;
    } else {
      this.base = document.createElement('canvas');
      const baseCtx = this.base.getContext('2d');
      if (!baseCtx) throw new Error('Canvas 2D no disponible.');
      this.baseCtx = baseCtx;
    }
  }

  get width(): number {
    return this.canvas.width;
  }

  get height(): number {
    return this.canvas.height;
  }

  /** Ajusta la resolución interna del lienzo a la del proyecto (o de la exportación). */
  setResolution(width: number, height: number): void {
    this.canvas.width = width;
    this.canvas.height = height;
    this.base.width = width;
    this.base.height = height;
    this.clear();
  }

  /** Filtro para los próximos cuadros de video (el del clip actual). */
  setFilter(filter: FilterSettings | null | undefined): void {
    this.filter = isNeutralFilter(filter) ? null : filter!;
  }

  /** Dibuja el cuadro ajustado al lienzo (letterbox) y le aplica el filtro del clip. */
  private drawVideo(ctx: CanvasRenderingContext2D, sample: VideoSample): void {
    const { width: W, height: H } = ctx.canvas;
    sample.drawWithFit(ctx, { fit: 'contain' });
    if (this.filter) {
      const scale = Math.min(W / sample.displayWidth, H / sample.displayHeight);
      const w = sample.displayWidth * scale;
      const h = sample.displayHeight * scale;
      this.applyFilter(ctx, (W - w) / 2, (H - h) / 2, w, h);
    }
  }

  private applyFilter(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    if (!this.filter) return;
    this.filterPass ??= new FilterPass();
    this.filterPass.apply(ctx, this.filter, x, y, w, h);
  }

  /** Base en negro (por ejemplo, donde no hay video) y presenta. */
  clear(): void {
    this.live = false;
    this.baseCtx.fillStyle = '#000';
    this.baseCtx.fillRect(0, 0, this.base.width, this.base.height);
    this.present();
  }

  /**
   * Reproducción: dibuja el cuadro y las capas directo en el lienzo visible, sin pasar por la
   * base (una copia completa menos por cuadro). La base queda desactualizada: al pausar hay que
   * volver a dibujar el cuadro con drawFrame/drawSample.
   */
  drawSampleLive(sample: VideoSample): void {
    if (this.direct) {
      this.drawSample(sample);
      return;
    }
    const { width: W, height: H } = this.canvas;
    this.live = true;
    this.ctx.fillStyle = '#000';
    this.ctx.fillRect(0, 0, W, H);
    this.drawVideo(this.ctx, sample);
    for (const o of this.overlays) drawOverlay(this.ctx, o, W, H, this.getImage);
  }

  /** Dibuja un cuadro decodificado (respeta la rotación de los videos de celular). */
  drawSample(sample: VideoSample): void {
    this.live = false;
    this.baseCtx.fillStyle = '#000';
    this.baseCtx.fillRect(0, 0, this.base.width, this.base.height);
    this.drawVideo(this.baseCtx, sample);
    this.present();
  }

  /** Dibuja un cuadro ya convertido a canvas, centrado y ajustado (letterbox). */
  drawFrame(frame: Drawable): void {
    this.live = false;
    const { width: cw, height: ch } = this.base;
    const scale = Math.min(cw / frame.width, ch / frame.height);
    const w = frame.width * scale;
    const h = frame.height * scale;
    this.baseCtx.fillStyle = '#000';
    this.baseCtx.fillRect(0, 0, cw, ch);
    this.baseCtx.drawImage(frame, (cw - w) / 2, (ch - h) / 2, w, h);
    this.applyFilter(this.baseCtx, (cw - w) / 2, (ch - h) / 2, w, h);
    this.present();
  }

  /** Cambia las capas visibles y redibuja la composición (sin tocar el video). */
  setOverlays(overlays: CompositionOverlay[]): void {
    const same =
      overlays.length === this.overlays.length && overlays.every((o, i) => o === this.overlays[i]);
    this.overlays = overlays;
    // En modo directo o durante la reproducción, las capas se dibujan con el próximo cuadro
    // (la base no tiene el cuadro actual).
    if (!same && !this.direct && !this.live) this.present();
  }

  /** Combina la base con las capas en el lienzo visible. */
  present(): void {
    const { width: W, height: H } = this.canvas;
    if (!this.direct) this.ctx.drawImage(this.base, 0, 0);
    for (const o of this.overlays) drawOverlay(this.ctx, o, W, H, this.getImage);
  }
}
