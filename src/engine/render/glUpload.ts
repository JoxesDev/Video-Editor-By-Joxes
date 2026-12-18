// SPDX-License-Identifier: GPL-3.0-or-later

/** Tamaño con el que se reservó una textura (para reutilizar su memoria). */
export interface TextureSize {
  w: number;
  h: number;
}

const sizeOf = (src: TexImageSource): [number, number] => {
  if (typeof HTMLImageElement !== 'undefined' && src instanceof HTMLImageElement) return [src.naturalWidth, src.naturalHeight];
  if (typeof HTMLVideoElement !== 'undefined' && src instanceof HTMLVideoElement) return [src.videoWidth, src.videoHeight];
  if (typeof VideoFrame !== 'undefined' && src instanceof VideoFrame) return [src.displayWidth, src.displayHeight];
  const s = src as { width: number; height: number };
  return [s.width, s.height];
};

/**
 * Sube una imagen a la textura ya enlazada. Si tiene el mismo tamaño que la vez anterior, se
 * reescribe la memoria que ya tenía (texSubImage2D) en vez de reservarla de nuevo en cada cuadro:
 * menos trabajo para la GPU y menos picos de memoria en el celular.
 */
export function uploadTexture(gl: WebGLRenderingContext, size: TextureSize, src: TexImageSource): void {
  const [w, h] = sizeOf(src);
  if (w > 0 && w === size.w && h === size.h) {
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
    return;
  }
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  size.w = w;
  size.h = h;
}
