// SPDX-License-Identifier: GPL-3.0-or-later
import { createId } from '@/shared/lib/time';
import { audioEnd } from '@/features/project';
import { idbByIndex, idbGet, idbGetAll, idbWrite } from './idb';
import { deleteBlob, keysInUse, listBlobKeys } from './blobs';
import { PROJECT_FORMAT, migrate, proxyKey, type Checkpoint, type ProjectDoc, type ProjectMeta } from '../lib/format';

/** Puntos guardados que se conservan por proyecto (los más viejos se borran). */
export const MAX_CHECKPOINTS = 10;

export const emptyDoc = (): ProjectDoc => ({
  format: PROJECT_FORMAT,
  app: __APP_VERSION__,
  media: [],
  clips: [],
  overlays: [],
  audioClips: [],
});

/** Proyectos guardados, el último editado primero. */
export async function listProjects(): Promise<ProjectMeta[]> {
  const all = await idbGetAll<ProjectMeta>('projects');
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}

export const getMeta = (id: string) => idbGet<ProjectMeta>('projects', id);

export async function getDoc(id: string): Promise<ProjectDoc> {
  const row = await idbGet<{ id: string; doc: unknown }>('docs', id);
  if (!row) throw new Error('No se encontró el proyecto.');
  return migrate(row.doc);
}

/** Nombre libre: "Proyecto 3", o "Mi video (2)" si ya existe "Mi video". */
export async function uniqueName(base: string): Promise<string> {
  const names = new Set((await listProjects()).map((p) => p.name));
  if (!names.has(base)) return base;
  for (let i = 2; ; i++) if (!names.has(`${base} (${i})`)) return `${base} (${i})`;
}

export async function nextDefaultName(): Promise<string> {
  const count = (await listProjects()).length;
  return uniqueName(`Proyecto ${count + 1}`);
}

export async function createProject(name: string, doc: ProjectDoc = emptyDoc()): Promise<ProjectMeta> {
  const now = Date.now();
  const meta = metaFor({ id: createId(), name, createdAt: now }, doc, now);
  await idbWrite([
    { store: 'projects', put: meta },
    { store: 'docs', put: { id: meta.id, doc } },
  ]);
  return meta;
}

/** Datos de la tarjeta calculados desde la edición. */
export function metaFor(base: Pick<ProjectMeta, 'id' | 'name' | 'createdAt'>, doc: ProjectDoc, updatedAt: number): ProjectMeta {
  const firstClipMedia = doc.media.find((m) => m.id === doc.clips[0]?.mediaId);
  const keys = new Set<string>();
  let size = 0;
  for (const m of doc.media) {
    if (keys.has(m.key)) continue;
    keys.add(m.key);
    size += m.size;
  }
  return {
    ...base,
    updatedAt,
    duration: docDuration(doc),
    thumbnail: firstClipMedia?.thumbnail ?? doc.media.find((m) => m.thumbnail)?.thumbnail,
    format: doc.format,
    mediaKeys: [...keys],
    size,
  };
}

function docDuration(doc: ProjectDoc): number {
  const main = doc.clips.reduce((t, c) => t + (c.out - c.in) / (c.speed ?? 1), 0);
  const overlays = doc.overlays.reduce((t, o) => Math.max(t, o.start + o.duration), 0);
  const audio = doc.audioClips.reduce((t, a) => Math.max(t, audioEnd(a)), 0);
  return Math.max(main, overlays, audio);
}

/** Guarda la edición (guardado automático). No guarda sobre un proyecto de formato más nuevo. */
export async function saveDoc(id: string, doc: ProjectDoc): Promise<ProjectMeta> {
  const meta = await getMeta(id);
  if (!meta) throw new Error('El proyecto ya no existe.');
  if (meta.format > PROJECT_FORMAT) throw new Error('Proyecto de una versión más nueva: no se guarda.');
  const next = metaFor(meta, doc, Date.now());
  await idbWrite([
    { store: 'projects', put: next },
    { store: 'docs', put: { id, doc } },
  ]);
  return next;
}

export async function renameProject(id: string, name: string): Promise<void> {
  const meta = await getMeta(id);
  if (!meta) return;
  await idbWrite([{ store: 'projects', put: { ...meta, name: name.trim() || meta.name } }]);
}

/** Copia la edición (los archivos se comparten: no ocupan más espacio). */
export async function duplicateProject(id: string): Promise<ProjectMeta> {
  const [meta, doc] = await Promise.all([getMeta(id), getDoc(id)]);
  return createProject(await uniqueName(`${meta?.name ?? 'Proyecto'} (copia)`), doc);
}

export async function deleteProject(id: string): Promise<void> {
  const checkpoints = await listCheckpoints(id);
  await idbWrite([
    { store: 'projects', delete: id },
    { store: 'docs', delete: id },
    ...checkpoints.map((c) => ({ store: 'checkpoints' as const, delete: c.id })),
  ]);
  await collectGarbage();
}

// ── Puntos guardados ─────────────────────────────────────────────────────────

export async function listCheckpoints(projectId: string): Promise<Checkpoint[]> {
  const all = await idbByIndex<Checkpoint>('checkpoints', 'projectId', projectId);
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function addCheckpoint(projectId: string, doc: ProjectDoc, label: string): Promise<Checkpoint> {
  const checkpoint: Checkpoint = {
    id: createId(),
    projectId,
    createdAt: Date.now(),
    label,
    duration: docDuration(doc),
    doc,
  };
  const old = (await listCheckpoints(projectId)).slice(MAX_CHECKPOINTS - 1);
  await idbWrite([
    { store: 'checkpoints', put: checkpoint },
    ...old.map((c) => ({ store: 'checkpoints' as const, delete: c.id })),
  ]);
  if (old.length) void collectGarbage();
  return checkpoint;
}

/**
 * Borra los archivos que ya no usa ningún proyecto ni punto guardado.
 * Solo borra claves que reconoce como suyas (por si la app guardara otras cosas en OPFS).
 */
export async function collectGarbage(): Promise<void> {
  try {
    const used = new Set<string>(keysInUse);
    const add = (doc: unknown) => {
      for (const m of (doc as ProjectDoc | undefined)?.media ?? []) {
        used.add(m.key);
        used.add(proxyKey(m.key));
      }
    };
    const docs = await idbGetAll<{ doc: unknown }>('docs');
    docs.forEach((d) => add(d.doc));
    (await idbGetAll<Checkpoint>('checkpoints')).forEach((c) => add(c.doc));
    // Un proyecto de formato más nuevo puede usar claves que esta versión no entiende: si hay
    // alguno, no se borra nada.
    if (docs.some((d) => ((d.doc as ProjectDoc | undefined)?.format ?? 0) > PROJECT_FORMAT)) return;
    for (const key of await listBlobKeys()) {
      if (!used.has(key) && /^[0-9a-z]+-[0-9a-f]{24}(\.copia)?$/.test(key)) await deleteBlob(key);
    }
  } catch (err) {
    console.warn('No se pudieron limpiar los archivos', err);
  }
}

/** Espacio usado y disponible para el sitio, si el navegador lo informa. */
export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
  try {
    const e = await navigator.storage?.estimate?.();
    return e?.usage !== undefined && e.quota !== undefined ? { usage: e.usage, quota: e.quota } : null;
  } catch {
    return null;
  }
}

/** Pide que el navegador no borre los proyectos cuando le falte espacio. */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (await navigator.storage?.persisted?.()) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}
