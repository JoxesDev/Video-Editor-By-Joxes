// SPDX-License-Identifier: GPL-3.0-or-later
import { VideoSource } from './VideoSource';

/**
 * Mantiene abierta una VideoSource por archivo importado, para que la reproducción y las
 * miniaturas no vuelvan a abrir el mismo archivo.
 */
export class SourcePool {
  private readonly loaded = new Map<string, VideoSource>();
  private readonly pending = new Map<string, Promise<VideoSource>>();

  load(id: string, file: Blob): Promise<VideoSource> {
    const existing = this.pending.get(id);
    if (existing) return existing;
    const promise = VideoSource.open(file).then((source) => {
      this.loaded.set(id, source);
      return source;
    });
    promise.catch(() => this.pending.delete(id));
    this.pending.set(id, promise);
    return promise;
  }

  /** Fuente ya cargada, o undefined si todavía no termina de abrir. */
  get(id: string): VideoSource | undefined {
    return this.loaded.get(id);
  }

  release(id: string): void {
    this.loaded.get(id)?.dispose();
    this.loaded.delete(id);
    this.pending.delete(id);
  }
}
