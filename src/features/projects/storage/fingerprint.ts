// SPDX-License-Identifier: GPL-3.0-or-later
const SAMPLE = 1024 * 1024;

/**
 * Clave de un archivo según su contenido: tamaño + SHA-256 del primer y el último MB.
 * Lee solo 2 MB aunque el video pese varios GB, y reconoce el mismo archivo aunque cambie
 * de nombre (por ejemplo, el audio separado de un video, o el mismo video en dos proyectos).
 */
export async function fingerprint(blob: Blob): Promise<string> {
  const head = blob.slice(0, SAMPLE);
  const tail = blob.size > SAMPLE ? blob.slice(Math.max(SAMPLE, blob.size - SAMPLE)) : new Blob();
  const data = await new Blob([head, tail, String(blob.size)]).arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  const hex = Array.from(hash.subarray(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
  return `${blob.size.toString(36)}-${hex}`;
}
