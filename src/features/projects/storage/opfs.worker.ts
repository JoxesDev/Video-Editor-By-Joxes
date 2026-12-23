// SPDX-License-Identifier: GPL-3.0-or-later
/// <reference lib="webworker" />
/**
 * Copia archivos a OPFS (la carpeta privada del navegador) por pedazos de 4 MB.
 * Se hace en un worker porque Safari solo permite escribir en OPFS con
 * createSyncAccessHandle, que existe únicamente dentro de un worker. Así un video de
 * varios GB nunca se carga entero en la memoria.
 */
const CHUNK = 4 * 1024 * 1024;
const MEDIA_DIR = 'medios';

interface WriteRequest {
  id: number;
  name: string;
  blob: Blob;
}

self.onmessage = async (e: MessageEvent<WriteRequest>) => {
  const { id, name, blob } = e.data;
  let handle: FileSystemSyncAccessHandle | null = null;
  try {
    const root = await navigator.storage.getDirectory();
    const dir = await root.getDirectoryHandle(MEDIA_DIR, { create: true });
    const file = await dir.getFileHandle(name, { create: true });
    handle = await file.createSyncAccessHandle();
    handle.truncate(0);
    let offset = 0;
    let lastReport = 0;
    while (offset < blob.size) {
      const chunk = new Uint8Array(await blob.slice(offset, offset + CHUNK).arrayBuffer());
      let written = 0;
      while (written < chunk.byteLength) {
        written += handle.write(chunk.subarray(written), { at: offset + written });
      }
      offset += chunk.byteLength;
      if (offset - lastReport > 16 * CHUNK) {
        lastReport = offset;
        self.postMessage({ id, progress: offset / blob.size });
      }
    }
    handle.flush();
    handle.close();
    handle = null;
    self.postMessage({ id, done: true });
  } catch (err) {
    handle?.close();
    self.postMessage({ id, error: err instanceof Error ? `${err.name}: ${err.message}` : String(err) });
  }
};
