// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Base de datos de proyectos en IndexedDB (sin dependencias).
 *
 * Importante: /alpha y /beta están en el mismo dominio y comparten esta base. Solo se
 * agregan almacenes o índices nuevos al subir DB_VERSION; nunca se borran ni se renombran,
 * para que una versión más vieja de la app siga pudiendo abrirla.
 */
const DB_NAME = 'joxes-proyectos';
const DB_VERSION = 1;

/** Almacenes: datos de cada proyecto, su edición, los puntos guardados y archivos (respaldo sin OPFS). */
export type StoreName = 'projects' | 'docs' | 'checkpoints' | 'blobs';

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('docs')) db.createObjectStore('docs', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('checkpoints')) {
        db.createObjectStore('checkpoints', { keyPath: 'id' }).createIndex('projectId', 'projectId');
      }
      if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
    };
    req.onsuccess = () => {
      const db = req.result;
      // Otra pestaña con una versión más nueva pide actualizar: se cierra para no bloquearla.
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

const done = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

export async function idbGet<T>(store: StoreName, key: IDBValidKey): Promise<T | undefined> {
  const db = await openDb();
  return done(db.transaction(store).objectStore(store).get(key)) as Promise<T | undefined>;
}

export async function idbGetAll<T>(store: StoreName): Promise<T[]> {
  const db = await openDb();
  return done(db.transaction(store).objectStore(store).getAll()) as Promise<T[]>;
}

export async function idbGetAllKeys(store: StoreName): Promise<IDBValidKey[]> {
  const db = await openDb();
  return done(db.transaction(store).objectStore(store).getAllKeys());
}

export async function idbByIndex<T>(store: StoreName, index: string, value: IDBValidKey): Promise<T[]> {
  const db = await openDb();
  return done(db.transaction(store).objectStore(store).index(index).getAll(value)) as Promise<T[]>;
}

/**
 * Escribe y borra en varios almacenes en una sola transacción: o se guarda todo o nada
 * (así un proyecto nunca queda con los datos de la tarjeta y la edición desparejos).
 */
export async function idbWrite(
  ops: ({ store: StoreName; put: unknown; key?: IDBValidKey } | { store: StoreName; delete: IDBValidKey })[],
): Promise<void> {
  const db = await openDb();
  const stores = [...new Set(ops.map((o) => o.store))];
  const tx = db.transaction(stores, 'readwrite');
  for (const op of ops) {
    const store = tx.objectStore(op.store);
    if ('delete' in op) store.delete(op.delete);
    else store.put(op.put, op.key);
  }
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Se canceló el guardado.'));
  });
}
