// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Zip sin compresión (método "store"), escrito y leído a mano para no cargar los videos en
 * memoria: el archivo final es un Blob hecho de pedazos que apuntan a los archivos guardados,
 * y al leer se usan slice() del archivo elegido. Cualquier programa de zip puede abrirlo.
 * Límite: 4 GB en total (no se usa Zip64).
 */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

const CHUNK = 4 * 1024 * 1024;
export const ZIP_LIMIT = 0xffffffff;

/** CRC-32 de un Blob, leyéndolo por pedazos. */
export async function crc32(blob: Blob, onProgress?: (bytes: number) => void): Promise<number> {
  let crc = 0xffffffff;
  for (let offset = 0; offset < blob.size; offset += CHUNK) {
    const data = new Uint8Array(await blob.slice(offset, offset + CHUNK).arrayBuffer());
    for (let i = 0; i < data.length; i++) crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
    onProgress?.(data.length);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export interface ZipEntry {
  name: string;
  data: Blob;
}

/** Arma el zip. `onProgress` va de 0 a 1 (calcular los CRC es lo que tarda). */
export async function writeZip(entries: ZipEntry[], onProgress?: (p: number) => void): Promise<Blob> {
  const total = entries.reduce((t, e) => t + e.data.size, 0) || 1;
  let read = 0;
  const encoder = new TextEncoder();
  const parts: BlobPart[] = [];
  const central: Uint8Array<ArrayBuffer>[] = [];
  let offset = 0;
  const now = new Date();
  const time = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
  const date = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();

  for (const entry of entries) {
    const name = encoder.encode(entry.name) as Uint8Array<ArrayBuffer>;
    const crc = await crc32(entry.data, (n) => {
      read += n;
      onProgress?.(read / total);
    });
    const size = entry.data.size;
    if (offset + size + 30 + name.length > ZIP_LIMIT) throw new Error('El proyecto pesa más de 4 GB: expórtalo en modo ligero.');

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // nombres en UTF-8
    local.setUint16(8, 0, true); // sin compresión
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, size, true);
    local.setUint32(22, size, true);
    local.setUint16(26, name.length, true);
    local.setUint16(28, 0, true);
    parts.push(local.buffer, name, entry.data);

    const cd = new DataView(new ArrayBuffer(46 + name.length));
    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(4, 20, true);
    cd.setUint16(6, 20, true);
    cd.setUint16(8, 0x0800, true);
    cd.setUint16(10, 0, true);
    cd.setUint16(12, time, true);
    cd.setUint16(14, date, true);
    cd.setUint32(16, crc, true);
    cd.setUint32(20, size, true);
    cd.setUint32(24, size, true);
    cd.setUint16(28, name.length, true);
    cd.setUint32(42, offset, true);
    new Uint8Array(cd.buffer).set(name, 46);
    central.push(new Uint8Array(cd.buffer));
    offset += 30 + name.length + size;
  }

  const cdSize = central.reduce((t, c) => t + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, cdSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
}

/** Lee el índice de un zip y devuelve cada archivo como un pedazo (slice) del original. */
export async function readZip(file: Blob): Promise<Map<string, Blob>> {
  const tailSize = Math.min(file.size, 22 + 0xffff);
  const tail = new DataView(await file.slice(file.size - tailSize).arrayBuffer());
  let eocd = -1;
  for (let i = tail.byteLength - 22; i >= 0; i--) {
    if (tail.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('El archivo no es un proyecto válido.');
  const count = tail.getUint16(eocd + 10, true);
  const cdSize = tail.getUint32(eocd + 12, true);
  const cdOffset = tail.getUint32(eocd + 16, true);
  const cd = new DataView(await file.slice(cdOffset, cdOffset + cdSize).arrayBuffer());
  const decoder = new TextDecoder();
  const result = new Map<string, Blob>();
  let p = 0;
  for (let i = 0; i < count; i++) {
    if (cd.getUint32(p, true) !== 0x02014b50) throw new Error('El proyecto está dañado.');
    const method = cd.getUint16(p + 10, true);
    const packed = cd.getUint32(p + 20, true);
    const size = cd.getUint32(p + 24, true);
    const nameLen = cd.getUint16(p + 28, true);
    const extraLen = cd.getUint16(p + 30, true);
    const commentLen = cd.getUint16(p + 32, true);
    const localOffset = cd.getUint32(p + 42, true);
    const name = decoder.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    const local = new DataView(await file.slice(localOffset, localOffset + 30).arrayBuffer());
    const start = localOffset + 30 + local.getUint16(26, true) + local.getUint16(28, true);
    if (method === 0) {
      result.set(name, file.slice(start, start + size));
    } else if (method === 8 && size < 64 * 1024 * 1024 && typeof DecompressionStream !== 'undefined') {
      // Alguien volvió a comprimir el proyecto con otro programa: se descomprime (solo archivos chicos).
      const stream = file.slice(start, start + packed).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      result.set(name, await new Response(stream).blob());
    }
  }
  return result;
}
