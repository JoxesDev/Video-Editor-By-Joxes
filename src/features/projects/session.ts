// SPDX-License-Identifier: GPL-3.0-or-later
import { create } from 'zustand';
import {
  DEFAULT_ASPECT,
  DEFAULT_FIT,
  loadAudio,
  loadImage,
  proxyListeners,
  releaseAllSources,
  sourcePool,
  useProjectStore,
  type MediaItem,
} from '@/features/project';
import { usePlaybackStore } from '@/features/preview';
import { ensureProxy } from '@/features/media-library';
import { toast } from '@/shared/lib/toast';
import { fingerprint } from './storage/fingerprint';
import { getBlob, keysInUse, putBlob, QuotaError } from './storage/blobs';
import {
  addCheckpoint,
  createProject,
  getDoc,
  getMeta,
  nextDefaultName,
  requestPersistence,
  saveDoc,
} from './storage/repo';
import { PROJECT_FORMAT, proxyKey, type Checkpoint, type ProjectDoc, type SavedMedia } from './lib/format';

/** Espera tras el último cambio antes de guardar solo (para no escribir en cada arrastre). */
const AUTOSAVE_DELAY = 1500;

type SaveState = 'saved' | 'pending' | 'saving' | 'error';

interface ProjectsState {
  /** Proyecto abierto en el editor; null = pantalla "Mis proyectos". */
  currentId: string | null;
  name: string;
  /** Mientras se abre un proyecto (cargando su edición). */
  opening: boolean;
  saveState: SaveState;
  savedAt: number | null;
  /** Archivos que se están copiando al almacenamiento, y su avance (0–1). */
  copying: { count: number; progress: number };
  /** Se está esperando que terminen de copiarse los archivos para salir. */
  closing: boolean;
}

export const useProjectsStore = create<ProjectsState>(() => ({
  currentId: null,
  name: '',
  opening: false,
  saveState: 'saved',
  savedAt: null,
  copying: { count: 0, progress: 0 },
  closing: false,
}));

const setState = useProjectsStore.setState;
const project = () => useProjectStore.getState();

// ── Estado interno de la sesión ──────────────────────────────────────────────

/** Tamaño original de cada medio guardado (para reconocer un archivo que falta). */
const savedSizes = new Map<string, number>();
export const expectedSize = (mediaId: string) => savedSizes.get(mediaId);

/** Medios cuya copia liviana ya está guardada. */
const proxySaved = new Set<string>();
/** Medios que se están copiando (o ya se copiaron) al almacenamiento. */
const persisting = new Map<string, Promise<string | undefined>>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let saveChain: Promise<void> = Promise.resolve();
/** Mientras se carga un proyecto, sus cambios en el store no cuentan como ediciones. */
let restoring = false;

// ── Guardar ──────────────────────────────────────────────────────────────────

/** La edición actual en el formato guardado. */
function buildDoc(): ProjectDoc {
  const { aspect, fit, media, clips, overlays, audioClips } = project();
  const saved: SavedMedia[] = [];
  for (const m of media) {
    if (m.status === 'unsupported') continue;
    saved.push({
      id: m.id,
      name: m.name,
      kind: m.kind,
      // Sin clave: el archivo todavía no se alcanzó a guardar (al reabrir pedirá buscarlo).
      key: m.key ?? '',
      // Mientras carga, o si falta, el medio tiene un marcador vacío: se conserva el tamaño guardado.
      size: m.file.size || savedSizes.get(m.id) || 0,
      type: m.file.type,
      info: m.info,
      image: m.image,
      audio: m.audio,
      thumbnail: m.thumbnail,
      hasProxy: proxySaved.has(m.id) || undefined,
    });
  }
  const used = new Set(saved.map((m) => m.id));
  return {
    format: PROJECT_FORMAT,
    app: __APP_VERSION__,
    aspect,
    fit,
    media: saved,
    clips: clips.filter((c) => used.has(c.mediaId)),
    overlays: overlays.filter(
      (o) => (o.kind !== 'image' || used.has(o.imageId)) && (o.kind !== 'video' || used.has(o.videoId)),
    ),
    audioClips: audioClips.filter((a) => used.has(a.mediaId)),
  };
}

function scheduleSave(): void {
  if (!useProjectsStore.getState().currentId) return;
  clearTimeout(saveTimer);
  setState({ saveState: 'pending' });
  saveTimer = setTimeout(() => void flush(), AUTOSAVE_DELAY);
}

/** Guarda ya la edición pendiente (y espera a que termine). */
export function flush(): Promise<void> {
  clearTimeout(saveTimer);
  saveTimer = undefined;
  const id = useProjectsStore.getState().currentId;
  if (!id) return saveChain;
  const doc = buildDoc();
  saveChain = saveChain.then(async () => {
    setState({ saveState: 'saving' });
    try {
      await saveDoc(id, doc);
      if (useProjectsStore.getState().currentId === id && saveTimer === undefined) {
        setState({ saveState: 'saved', savedAt: Date.now() });
      }
    } catch (err) {
      console.error('No se pudo guardar el proyecto', err);
      setState({ saveState: 'error' });
      toast('No se pudo guardar el proyecto');
    }
  });
  return saveChain;
}

/** Copia el archivo de un medio al almacenamiento (una sola vez por medio). */
function persistMedia(item: MediaItem): Promise<string | undefined> {
  const existing = persisting.get(item.id);
  if (existing) return existing;
  const projectId = useProjectsStore.getState().currentId;
  const file = item.file;
  const job = (async () => {
    const copying = useProjectsStore.getState().copying;
    setState({ copying: { count: copying.count + 1, progress: 0 } });
    try {
      const key = await fingerprint(file);
      keysInUse.add(key);
      await putBlob(key, file, (p) => setState((s) => ({ copying: { ...s.copying, progress: p } })));
      if (useProjectsStore.getState().currentId === projectId) project().updateMedia(item.id, { key });
      return key;
    } catch (err) {
      console.error('No se pudo guardar el archivo', err);
      toast(err instanceof QuotaError ? err.message : `${item.name}: no se pudo guardar el archivo`);
      persisting.delete(item.id);
      return undefined;
    } finally {
      setState((s) => ({ copying: { count: Math.max(0, s.copying.count - 1), progress: 0 } }));
    }
  })();
  persisting.set(item.id, job);
  return job;
}

/** Espera a que terminen de copiarse los archivos pendientes. */
async function waitForCopies(): Promise<void> {
  await Promise.all(persisting.values());
}

// Cambios del proyecto → guardado automático y copia de los archivos nuevos.
useProjectStore.subscribe((s, prev) => {
  if (restoring || !useProjectsStore.getState().currentId) return;
  if (s.media !== prev.media) {
    for (const m of s.media) if (m.status === 'ready' && !m.key && !persisting.has(m.id)) void persistMedia(m);
  }
  if (
    s.aspect !== prev.aspect ||
    s.fit !== prev.fit ||
    s.media !== prev.media ||
    s.clips !== prev.clips ||
    s.overlays !== prev.overlays ||
    s.audioClips !== prev.audioClips
  ) {
    scheduleSave();
  }
});

// Copia liviana lista → se guarda para no volver a crearla al reabrir.
proxyListeners.add((mediaId, blob) => {
  const projectId = useProjectsStore.getState().currentId;
  const item = project().media.find((m) => m.id === mediaId);
  if (!projectId || !item) return;
  void (async () => {
    const key = item.key ?? (await persistMedia(item));
    if (!key) return;
    try {
      keysInUse.add(proxyKey(key));
      await putBlob(proxyKey(key), blob);
      if (useProjectsStore.getState().currentId !== projectId) return;
      proxySaved.add(mediaId);
      scheduleSave();
    } catch (err) {
      console.warn('No se pudo guardar la copia liviana', err);
    }
  })();
});

// Al salir de la app o pasarla a segundo plano (iPhone puede cerrarla sin aviso), se guarda ya.
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && saveTimer !== undefined) void flush();
  });
  window.addEventListener('pagehide', () => {
    if (saveTimer !== undefined) void flush();
  });
}

// ── Abrir y cerrar ───────────────────────────────────────────────────────────

function resetSession(): void {
  clearTimeout(saveTimer);
  saveTimer = undefined;
  releaseAllSources(project().media.map((m) => m.id));
  proxySaved.clear();
  savedSizes.clear();
  persisting.clear();
  keysInUse.clear();
  usePlaybackStore.setState({ currentTime: 0, playing: false });
}

/** Abre un archivo según su tipo (como al importarlo, pero sin agregarlo a la línea de tiempo). */
async function loadMediaFile(item: MediaItem, file: File, savedProxy?: string): Promise<void> {
  const { updateMedia } = project();
  const stillHere = () => project().media.some((m) => m.id === item.id);
  try {
    if (item.kind === 'image') {
      const { width, height, thumbnail } = await loadImage(item.id, file);
      if (stillHere()) updateMedia(item.id, { file, status: 'ready', image: { width, height }, thumbnail });
    } else if (item.kind === 'audio') {
      const source = await loadAudio(item.id, file);
      if (stillHere()) updateMedia(item.id, { file, status: 'ready', audio: source.info });
    } else {
      const source = await sourcePool.load(item.id, file);
      if (!stillHere()) return;
      const thumbnail = item.thumbnail ?? (await source.thumbnail()) ?? undefined;
      updateMedia(item.id, { file, status: 'ready', info: source.info, thumbnail });
      const proxy = savedProxy ? await getBlob(savedProxy) : undefined;
      if (proxy && stillHere()) {
        await sourcePool.setProxy(item.id, proxy);
        proxySaved.add(item.id);
        updateMedia(item.id, { proxy: { status: 'ready', progress: 1 } });
      } else {
        const onlyAsLayer = !project().clips.some((c) => c.mediaId === item.id);
        ensureProxy(item.id, onlyAsLayer);
      }
    }
    usePlaybackStore.getState().player?.refreshSources();
  } catch (err) {
    console.warn('No se pudo abrir el archivo guardado', err);
    if (stillHere()) updateMedia(item.id, { status: 'unsupported', error: 'No se pudo abrir el archivo guardado.' });
  }
}

/** Abre un proyecto guardado en el editor. */
export async function openProject(id: string): Promise<void> {
  if (useProjectsStore.getState().currentId) await closeProject();
  setState({ opening: true });
  try {
    const [meta, doc] = await Promise.all([getMeta(id), getDoc(id)]);
    if (!meta) throw new Error('No se encontró el proyecto.');
    resetSession();
    for (const m of doc.media) savedSizes.set(m.id, m.size);
    const media: MediaItem[] = doc.media.map((m) => ({
      id: m.id,
      name: m.name,
      kind: m.kind,
      key: m.key || undefined,
      // Marcador hasta leer el archivo guardado (no se carga nada en memoria todavía).
      file: new File([], m.name, { type: m.type }),
      status: 'loading',
      info: m.info,
      image: m.image,
      audio: m.audio,
      thumbnail: m.thumbnail,
    }));
    restoring = true;
    project().replaceProject({
      aspect: doc.aspect ?? DEFAULT_ASPECT,
      fit: doc.fit ?? DEFAULT_FIT,
      media,
      clips: doc.clips,
      overlays: doc.overlays,
      audioClips: doc.audioClips,
    });
    restoring = false;
    setState({ currentId: id, name: meta.name, saveState: 'saved', savedAt: meta.updatedAt });

    // Archivos: uno a la vez (abrir varios videos juntos le pesa a un iPhone).
    for (const saved of doc.media) {
      if (useProjectsStore.getState().currentId !== id) return;
      const item = project().media.find((m) => m.id === saved.id);
      if (!item) continue;
      const blob = saved.key ? await getBlob(saved.key) : undefined;
      if (!blob || blob.size !== saved.size) {
        project().updateMedia(saved.id, { status: 'missing' });
        continue;
      }
      keysInUse.add(saved.key);
      // Ya está guardado: no se vuelve a copiar.
      persisting.set(saved.id, Promise.resolve(saved.key));
      const file = new File([blob], saved.name, { type: saved.type, lastModified: blob.lastModified });
      await loadMediaFile(item, file, saved.hasProxy ? proxyKey(saved.key) : undefined);
    }
  } finally {
    restoring = false;
    setState({ opening: false });
  }
}

/** Crea un proyecto vacío y lo abre. */
export async function newProject(): Promise<void> {
  void requestPersistence();
  const meta = await createProject(await nextDefaultName());
  await openProject(meta.id);
}

/** Vuelve a "Mis proyectos" guardando todo antes. */
export async function closeProject(): Promise<void> {
  if (!useProjectsStore.getState().currentId) return;
  if (useProjectsStore.getState().copying.count > 0) {
    setState({ closing: true });
    await waitForCopies();
  }
  await flush();
  resetSession();
  restoring = true;
  project().replaceProject({ aspect: DEFAULT_ASPECT, fit: DEFAULT_FIT, media: [], clips: [], overlays: [], audioClips: [] });
  restoring = false;
  setState({ currentId: null, name: '', closing: false, saveState: 'saved', savedAt: null });
}

export function setCurrentName(name: string): void {
  setState({ name });
}

// ── Botón Guardar y puntos guardados ─────────────────────────────────────────

const dateLabel = (t: number) =>
  new Date(t).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Botón Guardar: guarda ya y crea un punto guardado al que se puede volver. */
export async function saveCheckpoint(): Promise<void> {
  const id = useProjectsStore.getState().currentId;
  if (!id) return;
  if (useProjectsStore.getState().copying.count > 0) toast('Guardando los archivos…');
  await waitForCopies();
  await flush();
  if (useProjectsStore.getState().saveState === 'error') return;
  await addCheckpoint(id, buildDoc(), dateLabel(Date.now()));
  toast('Proyecto guardado');
}

/** Vuelve a un punto guardado. Antes guarda el estado actual como otro punto, por si acaso. */
export async function restoreCheckpoint(checkpoint: Checkpoint): Promise<void> {
  const id = useProjectsStore.getState().currentId;
  if (!id || checkpoint.projectId !== id) return;
  await waitForCopies();
  await flush();
  await addCheckpoint(id, buildDoc(), `Antes de restaurar · ${dateLabel(Date.now())}`);
  await saveDoc(id, checkpoint.doc);
  // Se cierra sin guardar (si no, el estado actual pisaría el punto recién restaurado).
  resetSession();
  setState({ currentId: null });
  await openProject(id);
  toast(`Se restauró el punto del ${checkpoint.label}`);
}

// ── Archivos que faltan ──────────────────────────────────────────────────────

/** Vincula de nuevo un archivo que falta (proyecto importado en modo ligero). */
export async function relinkMedia(mediaId: string, file: File): Promise<void> {
  const item = project().media.find((m) => m.id === mediaId);
  if (!item) return;
  project().updateMedia(mediaId, { file, status: 'loading', key: undefined, name: file.name });
  persisting.delete(mediaId);
  await loadMediaFile({ ...item, file }, file);
}
