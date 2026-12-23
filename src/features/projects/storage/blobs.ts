// SPDX-License-Identifier: GPL-3.0-or-later
import { idbGet, idbGetAllKeys, idbWrite } from './idb';

/**
 * Archivos de los proyectos (videos, fotos, audios y copias livianas), por clave.
 * Se guardan en OPFS; si el navegador no lo permite, en IndexedDB.
 * Una clave identifica el contenido del archivo (ver fingerprint.ts): el mismo video usado
 * en varios proyectos se guarda una sola vez.
 */
const MEDIA_DIR = 'medios';

let worker: Worker | null = null;
let nextId = 0;
const pending = new Map<number, { resolve: () => void; reject: (e: Error) => void; onProgress?: (p: number) => void }>();
/** null = todavía no se sabe; se prueba la primera vez. */
let opfsOk: boolean | null = null;

async function mediaDir(): Promise<FileSystemDirectoryHandle | null> {
  if (opfsOk === false || !navigator.storage?.getDirectory) return null;
  try {
    const root = await navigator.storage.getDirectory();
    return await root.getDirectoryHandle(MEDIA_DIR, { create: true });
  } catch {
    opfsOk = false;
    return null;
  }
}

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./opfs.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; progress?: number; done?: boolean; error?: string }>) => {
      const job = pending.get(e.data.id);
      if (!job) return;
      if (e.data.progress !== undefined) job.onProgress?.(e.data.progress);
      else {
        pending.delete(e.data.id);
        if (e.data.error) job.reject(new Error(e.data.error));
        else job.resolve();
      }
    };
  }
  return worker;
}

function writeOpfs(name: string, blob: Blob, onProgress?: (p: number) => void): Promise<void> {
  const id = nextId++;
  return new Promise<void>((resolve, reject) => {
    pending.set(id, { resolve, reject, onProgress });
    getWorker().postMessage({ id, name, blob });
  });
}

/** Claves que se están guardando ahora: la limpieza no las borra aunque ningún proyecto las use todavía. */
export const keysInUse = new Set<string>();

/** Guarda un archivo. Si ya existe con el mismo tamaño, no lo vuelve a copiar. */
export async function putBlob(key: string, blob: Blob, onProgress?: (p: number) => void): Promise<void> {
  const existing = await getBlob(key);
  if (existing && existing.size === blob.size) return;
  if (await mediaDir()) {
    try {
      await writeOpfs(key, blob, onProgress);
      opfsOk = true;
      return;
    } catch (err) {
      // Sin espacio no tiene sentido probar en IndexedDB: también fallaría.
      if (err instanceof Error && /quota/i.test(err.message)) throw new QuotaError();
      if (opfsOk) throw err;
      console.warn('OPFS no disponible, se usa IndexedDB', err);
      opfsOk = false;
    }
  }
  try {
    await idbWrite([{ store: 'blobs', put: blob, key }]);
  } catch (err) {
    if (err instanceof DOMException && err.name === 'QuotaExceededError') throw new QuotaError();
    throw err;
  }
}

export class QuotaError extends Error {
  constructor() {
    super('No queda espacio en el teléfono para guardar este archivo.');
  }
}

/** El archivo guardado (sin leerlo: es una referencia al disco), o undefined si no está. */
export async function getBlob(key: string): Promise<File | undefined> {
  const dir = await mediaDir();
  if (dir) {
    try {
      const file = await (await dir.getFileHandle(key)).getFile();
      if (file.size > 0) return file;
    } catch {
      // No está en OPFS: puede estar en IndexedDB.
    }
  }
  const blob = await idbGet<Blob>('blobs', key).catch(() => undefined);
  return blob ? new File([blob], key, { type: blob.type }) : undefined;
}

export async function deleteBlob(key: string): Promise<void> {
  const dir = await mediaDir();
  if (dir) await dir.removeEntry(key).catch(() => undefined);
  await idbWrite([{ store: 'blobs', delete: key }]).catch(() => undefined);
}

/** Todas las claves guardadas (para limpiar los archivos que ya no usa ningún proyecto). */
export async function listBlobKeys(): Promise<string[]> {
  const keys = new Set<string>();
  const dir = await mediaDir();
  if (dir) {
    for await (const name of dir.keys()) keys.add(name);
  }
  for (const k of await idbGetAllKeys('blobs').catch(() => [])) keys.add(String(k));
  return [...keys];
}
