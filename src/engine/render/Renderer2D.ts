// SPDX-License-Identifier: GPL-3.0-or-later
import type { VideoSample } from 'mediabunny';
import {
  drawOverlay,
  isAnimated,
  type CompositionOverlay,
  type ImageResolver,
  type VideoFrameResolver,
} from './overlays';
import { onFontLoaded } from './fonts';
import { sharedFilterPass, isNeutralFilter, type FilterSettings } from './filters';
import { ease, type TransitionType } from './transitions';
import { paintTransition } from './transitionPaint';

/** Cómo entra el video principal en el lienzo: completo (con bandas) o llenándolo (recortado). */
export type VideoFit = 'contain' | 'cover';

type Drawable = HTMLCanvasElement | OffscreenCanvas | HTMLImageElement;

/** Un cuadro de un clip: decodificado (VideoSample), en un canvas o una imagen, con su filtro. */
export interface Layer {
  frame: VideoSample | Drawable;
  filter?: FilterSettings | null;
  /** Ajuste propio del clip (por ejemplo, un fondo siempre llena); si falta, el del proyecto. */
  fit?: VideoFit;
}

/** Lo que se ve en un instante: un clip, o dos en medio de una transición. */
export interface Scene {
  a: Layer;
  b?: Layer;
  transition?: TransitionType;
  /** Avance de la transición, 0–1. */
  progress?: number;
}

const isSample = (f: Layer['frame']): f is VideoSample => 'drawWithFit' in f;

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
  /** Instante de la línea de tiempo de las capas (para sus animaciones). */
  private time = 0;
  private animated = false;
  /** El lienzo visible se está dibujando directo (reproducción): la base no está al día. */
  private live = false;
  private readonly scratches: (HTMLCanvasElement | undefined)[] = [];
  /** Cuadro actual de cada capa de video (lo entrega el reproductor o la exportación). */
  private videoFrames?: VideoFrameResolver;
  private offFont?: () => void;
  /** Cambiarlo no redibuja: lo hace quien lo cambia. */
  fit: VideoFit = 'contain';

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
      // Al terminar de descargar una fuente, el texto se vuelve a dibujar con ella.
      this.offFont = onFontLoaded(() => {
        if (!this.live && this.overlays.some((o) => o.kind === 'text')) this.present();
      });
    }
  }

  /** De dónde sacar el cuadro actual de las capas de video. */
  setVideoFrames(resolver: VideoFrameResolver): void {
    this.videoFrames = resolver;
  }

  /** La imagen de un clip fijo (foto o fondo en la pista principal). */
  image(id: string): Drawable | undefined {
    return this.getImage?.(id) as Drawable | undefined;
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

  /** Base en negro (por ejemplo, donde no hay video) y presenta. */
  clear(): void {
    this.live = false;
    this.baseCtx.fillStyle = '#000';
    this.baseCtx.fillRect(0, 0, this.base.width, this.base.height);
    this.present();
  }

  /**
   * Reproducción: dibuja la escena y las capas directo en el lienzo visible, sin pasar por la
   * base (una copia completa menos por cuadro). La base queda desactualizada: al pausar hay que
   * volver a dibujar con render().
   */
  renderLive(scene: Scene): void {
    if (this.direct) {
      this.render(scene);
      return;
    }
    if (this.animated) {
      // Con capas animadas se pasa por la base: así se pueden redibujar entre cuadros de video.
      this.render(scene);
      return;
    }
    const { width: W, height: H } = this.canvas;
    this.live = true;
    this.paint(this.ctx, scene);
    for (const o of this.overlays) drawOverlay(this.ctx, o, W, H, this.getImage, this.time, this.videoFrames);
  }

  /** Dibuja la escena en la base y presenta (vista previa en pausa y exportación). */
  render(scene: Scene): void {
    this.live = false;
    this.paint(this.baseCtx, scene);
    this.present();
  }

  // --- dibujo de la escena -------------------------------------------------------------------

  private paint(ctx: CanvasRenderingContext2D, scene: Scene): void {
    const { width: W, height: H } = ctx.canvas;
    const { a, b, transition } = scene;
    if (!b || !transition) {
      this.drawLayer(ctx, a);
      return;
    }
    const p = ease(scene.progress ?? 0);
    if (transition === 'black') {
      // Solo hace falta uno de los dos cuadros: se dibuja directo, sin lienzos auxiliares.
      this.drawLayer(ctx, p < 0.5 ? a : b);
      ctx.fillStyle = `rgba(0,0,0,${p < 0.5 ? p * 2 : (1 - p) * 2})`;
      ctx.fillRect(0, 0, W, H);
      return;
    }
    const sa = this.scratch(0);
    const sb = this.scratch(1);
    this.drawLayer(sa.getContext('2d')!, a);
    this.drawLayer(sb.getContext('2d')!, b);
    paintTransition(ctx as CanvasRenderingContext2D, sa, sb, transition, scene.progress ?? 0);
  }

  /** Fondo negro + cuadro ajustado (con bandas) o recortado para llenar + filtro del clip. */
  private drawLayer(ctx: CanvasRenderingContext2D, layer: Layer): void {
    const { width: W, height: H } = ctx.canvas;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    const f = layer.frame;
    const fit = layer.fit ?? this.fit;
    let fw: number;
    let fh: number;
    if (isSample(f)) {
      f.drawWithFit(ctx, { fit }); // respeta la rotación de los videos de celular
      fw = f.displayWidth;
      fh = f.displayHeight;
    } else {
      fw = f.width;
      fh = f.height;
      if (!fw || !fh) return; // lienzo ya liberado: queda en negro
    }
    const scale = fit === 'cover' ? Math.max(W / fw, H / fh) : Math.min(W / fw, H / fh);
    const w = fw * scale;
    const h = fh * scale;
    const x = (W - w) / 2;
    const y = (H - h) / 2;
    if (!isSample(f)) ctx.drawImage(f, x, y, w, h);
    if (layer.filter && !isNeutralFilter(layer.filter)) {
      // Al llenar, solo la parte visible (lo que sobra fuera del lienzo gastaría memoria).
      sharedFilterPass('clip').apply(ctx, layer.filter, Math.max(0, x), Math.max(0, y), Math.min(W, w), Math.min(H, h));
    }
  }

  /** Lienzos auxiliares para las transiciones (se crean al usarse por primera vez). */
  private scratch(i: 0 | 1): HTMLCanvasElement {
    let c = this.scratches[i];
    if (!c) {
      c = document.createElement('canvas');
      this.scratches[i] = c;
    }
    if (c.width !== this.canvas.width || c.height !== this.canvas.height) {
      c.width = this.canvas.width;
      c.height = this.canvas.height;
    }
    return c;
  }

  /**
   * Libera los lienzos auxiliares (la exportación a 1080p usa dos de ~8 MB para las
   * transiciones). Safari tarda en soltar la memoria de los lienzos que quedan sin uso.
   */
  dispose(): void {
    this.offFont?.();
    for (const c of this.scratches) if (c) c.width = c.height = 0;
    this.scratches.length = 0;
    this.overlays = [];
    if (!this.direct) this.base.width = this.base.height = 0;
  }

  /** Hay capas animadas a la vista: hay que redibujar aunque el video no cambie. */
  get hasAnimatedOverlays(): boolean {
    return this.animated;
  }

  /** Redibuja solo las capas animadas sobre el último cuadro (entre cuadros de video). */
  presentIfAnimated(): boolean {
    if (!this.animated || this.live || this.direct) return false;
    this.present();
    return true;
  }

  /**
   * Cambia las capas visibles (y el instante, para sus animaciones) y redibuja la composición
   * sin tocar el video.
   */
  setOverlays(overlays: CompositionOverlay[], time = this.time): void {
    const same =
      overlays.length === this.overlays.length && overlays.every((o, i) => o === this.overlays[i]);
    const moved = time !== this.time;
    this.overlays = overlays;
    this.time = time;
    this.animated = overlays.some(isAnimated);
    // En modo directo o durante la reproducción, las capas se dibujan con el próximo cuadro
    // (la base no tiene el cuadro actual).
    if ((!same || (moved && this.animated)) && !this.direct && !this.live) this.present();
  }

  /** Combina la base con las capas en el lienzo visible. */
  present(): void {
    const { width: W, height: H } = this.canvas;
    if (!this.direct) this.ctx.drawImage(this.base, 0, 0);
    for (const o of this.overlays) drawOverlay(this.ctx, o, W, H, this.getImage, this.time, this.videoFrames);
  }
}
