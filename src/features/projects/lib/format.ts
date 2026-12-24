// SPDX-License-Identifier: GPL-3.0-or-later
import type { AudioInfo, VideoInfo } from '@/engine';
import { isAspect, isFit, type AspectId, type AudioClip, type Clip, type Overlay, type VideoFit } from '@/features/project';

/**
 * Versión del formato de los proyectos guardados (y de los archivos .proyect).
 *
 * Reglas para no romper proyectos entre /alpha y /beta (comparten almacenamiento):
 * - Agregar un campo opcional NO sube el formato: una versión vieja lo ignora.
 * - Cambiar el significado o la forma de un campo SÍ lo sube, con su paso en `migrate`.
 * - Una versión que encuentra un formato mayor al suyo no abre ni guarda ese proyecto.
 */
export const PROJECT_FORMAT = 1;

/** Un medio del proyecto tal como se guarda (sin el archivo: va aparte, por su clave). */
export interface SavedMedia {
  id: string;
  name: string;
  kind: 'video' | 'image' | 'audio';
  /** Clave del archivo en el almacenamiento (ver fingerprint.ts). */
  key: string;
  size: number;
  type: string;
  info?: VideoInfo;
  image?: { width: number; height: number };
  audio?: AudioInfo;
  thumbnail?: string;
  /** Hay copia liviana guardada (clave `${key}.copia`). */
  hasProxy?: boolean;
}

/** La edición completa de un proyecto. */
export interface ProjectDoc {
  format: number;
  /** Versión de la app que lo guardó (para diagnosticar). */
  app: string;
  /** Relación de aspecto del lienzo (sin ella: 16:9, como todos los proyectos de antes). */
  aspect?: AspectId;
  /** Ajuste del video al lienzo (sin él: completo, con bandas). */
  fit?: VideoFit;
  media: SavedMedia[];
  clips: Clip[];
  overlays: Overlay[];
  audioClips: AudioClip[];
}

/** Lo que muestra la tarjeta del proyecto en "Mis proyectos". */
export interface ProjectMeta {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  /** Duración del video, en segundos. */
  duration: number;
  thumbnail?: string;
  format: number;
  /** Claves de los archivos que usa (para saber cuáles se pueden borrar). */
  mediaKeys: string[];
  /** Peso de sus archivos, en bytes. */
  size: number;
}

/** Un punto guardado con el botón Guardar: copia completa de la edición en ese momento. */
export interface Checkpoint {
  id: string;
  projectId: string;
  createdAt: number;
  label: string;
  duration: number;
  doc: ProjectDoc;
}

export const proxyKey = (key: string) => `${key}.copia`;

export class NewerFormatError extends Error {
  constructor() {
    super('Este proyecto se guardó con una versión más nueva del editor. Ábrelo desde esa versión.');
  }
}

/**
 * Lleva un proyecto guardado al formato actual. Lanza NewerFormatError si es de un formato
 * más nuevo (por ejemplo, guardado en /alpha y abierto desde /beta).
 */
export function migrate(raw: unknown): ProjectDoc {
  if (!raw || typeof raw !== 'object') throw new Error('El proyecto está dañado.');
  const doc = raw as Partial<ProjectDoc>;
  const format = typeof doc.format === 'number' ? doc.format : 0;
  if (format > PROJECT_FORMAT) throw new NewerFormatError();
  if (!Array.isArray(doc.media) || !Array.isArray(doc.clips)) throw new Error('El proyecto está dañado.');
  // (Aquí irán los pasos de un formato al siguiente: if (format < 2) { … }.)
  return {
    format: PROJECT_FORMAT,
    app: doc.app ?? '',
    aspect: isAspect(doc.aspect) ? doc.aspect : undefined,
    fit: isFit(doc.fit) ? doc.fit : undefined,
    media: doc.media,
    clips: doc.clips,
    overlays: doc.overlays ?? [],
    audioClips: doc.audioClips ?? [],
  };
}
