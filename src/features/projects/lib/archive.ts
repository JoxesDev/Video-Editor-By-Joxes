// SPDX-License-Identifier: GPL-3.0-or-later
import { getBlob, keysInUse, putBlob } from '../storage/blobs';
import { fingerprint } from '../storage/fingerprint';
import { createProject, getDoc, getMeta, uniqueName } from '../storage/repo';
import { PROJECT_FORMAT, migrate, type ProjectDoc } from './format';
import { readZip, writeZip, type ZipEntry } from './zip';

/**
 * Archivo propio del editor: `.proyect`.
 * Por dentro es un zip sin comprimir con:
 *   proyecto.json      → { tipo, formato, nombre, app, doc } (la edición)
 *   medios/<clave>.ext → los videos, fotos y audios (solo en modo completo)
 * Las copias livianas no se incluyen: se vuelven a crear al abrirlo.
 */
export const PROJECT_EXTENSION = '.proyect';
const KIND = 'joxes-editor/proyecto';

interface ProjectFile {
  tipo: string;
  formato: number;
  nombre: string;
  app: string;
  doc: ProjectDoc;
}

const extension = (name: string) => /\.[a-z0-9]{1,5}$/i.exec(name)?.[0].toLowerCase() ?? '';
const safeFileName = (name: string) => name.replace(/[\\/:*?"<>|]+/g, '-').trim() || 'proyecto';

/** Exporta un proyecto guardado. `withMedia`: completo (con los archivos) o ligero (solo la edición). */
export async function exportProject(id: string, withMedia: boolean, onProgress?: (p: number) => void): Promise<File> {
  const [meta, doc] = await Promise.all([getMeta(id), getDoc(id)]);
  if (!meta) throw new Error('No se encontró el proyecto.');
  const json: ProjectFile = { tipo: KIND, formato: PROJECT_FORMAT, nombre: meta.name, app: __APP_VERSION__, doc };
  const entries: ZipEntry[] = [
    { name: 'proyecto.json', data: new Blob([JSON.stringify(json)], { type: 'application/json' }) },
  ];
  if (withMedia) {
    const added = new Set<string>();
    for (const m of doc.media) {
      if (!m.key || added.has(m.key)) continue;
      const blob = await getBlob(m.key);
      if (!blob) continue;
      added.add(m.key);
      entries.push({ name: `medios/${m.key}${extension(m.name)}`, data: blob });
    }
  }
  const zip = await writeZip(entries, onProgress);
  const suffix = withMedia ? '' : ' (ligero)';
  return new File([zip], `${safeFileName(meta.name)}${suffix}${PROJECT_EXTENSION}`, {
    // Tipo genérico: con application/zip algunos sistemas le agregan ".zip" al nombre.
    type: 'application/octet-stream',
  });
}

/**
 * Importa un `.proyect` como proyecto nuevo y devuelve su id.
 * Los archivos que trae se guardan (comprobando su contenido); los que no trae quedan como
 * "falta el archivo", salvo que ya estén guardados en este dispositivo.
 */
export async function importProject(file: File, onProgress?: (p: number) => void): Promise<{ id: string; missing: number }> {
  const files = await readZip(file);
  const jsonBlob = files.get('proyecto.json');
  if (!jsonBlob) throw new Error('El archivo no es un proyecto del editor.');
  let parsed: ProjectFile;
  try {
    parsed = JSON.parse(await jsonBlob.text());
  } catch {
    throw new Error('El proyecto está dañado.');
  }
  if (parsed.tipo !== KIND) throw new Error('El archivo no es un proyecto del editor.');
  const doc = migrate(parsed.doc);

  // Archivos incluidos, por clave.
  const byKey = new Map<string, Blob>();
  for (const [name, blob] of files) {
    const match = /^medios\/([^/.]+)/.exec(name);
    if (match) byKey.set(match[1], blob);
  }
  const total = [...byKey.values()].reduce((t, b) => t + b.size, 0) || 1;
  let done = 0;
  const realKey = new Map<string, string>();
  for (const [key, blob] of byKey) {
    // La clave se vuelve a calcular: un archivo alterado no puede pisar otro ya guardado.
    const actual = await fingerprint(blob);
    keysInUse.add(actual);
    await putBlob(actual, blob, (p) => onProgress?.((done + p * blob.size) / total));
    done += blob.size;
    onProgress?.(done / total);
    realKey.set(key, actual);
  }

  let missing = 0;
  for (const m of doc.media) {
    const included = realKey.get(m.key);
    if (included) m.key = included;
    else if (!(m.key && (await getBlob(m.key))?.size === m.size)) missing++;
    m.hasProxy = undefined;
  }
  const meta = await createProject(await uniqueName(parsed.nombre || 'Proyecto importado'), doc);
  return { id: meta.id, missing };
}

/** Entrega un archivo: menú de compartir (iPhone: "Guardar en Archivos") o descarga. */
export async function deliverFile(file: File): Promise<void> {
  const canShare = typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  if (canShare && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ files: [file], title: file.name });
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
