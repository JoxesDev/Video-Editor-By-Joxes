// SPDX-License-Identifier: GPL-3.0-or-later
import type { VideoSample } from 'mediabunny';

type Drawable = HTMLCanvasElement | OffscreenCanvas;

/**
 * Renderizador mínimo con Canvas 2D: dibuja un frame centrado y ajustado (letterbox).
 * Más adelante se reemplaza por composición WebGL (PixiJS) con varias capas.
 */
export class Renderer2D {
  private readonly ctx: CanvasRenderingContext2D;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D no disponible.');
    this.ctx = ctx;
  }

  /** Ajusta la resolución interna del canvas a la del proyecto. */
  setResolution(width: number, height: number): void {
    this.canvas.width = width;
    this.canvas.height = height;
    this.clear();
  }

  clear(): void {
    this.ctx.fillStyle = '#000';
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /** Dibuja un cuadro decodificado (respeta la rotación de los videos de celular). */
  drawSample(sample: VideoSample): void {
    this.clear();
    sample.drawWithFit(this.ctx, { fit: 'contain' });
  }

  drawFrame(frame: Drawable): void {
    const { width: cw, height: ch } = this.canvas;
    const scale = Math.min(cw / frame.width, ch / frame.height);
    const w = frame.width * scale;
    const h = frame.height * scale;
    this.clear();
    this.ctx.drawImage(frame, (cw - w) / 2, (ch - h) / 2, w, h);
  }
}
