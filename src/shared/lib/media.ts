// SPDX-License-Identifier: GPL-3.0-or-later
/**
 * Tipos de archivo para los selectores. En iPhone, "audio/*" solo no basta: iOS deja los MP3 y
 * M4A bloqueados en Archivos. Con las extensiones y los tipos concretos sí los reconoce.
 */
export const AUDIO_ACCEPT = [
  'audio/*',
  'audio/mpeg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/flac',
  '.mp3',
  '.m4a',
  '.aac',
  '.wav',
  '.ogg',
  '.oga',
  '.opus',
  '.flac',
].join(',');
