// SPDX-License-Identifier: GPL-3.0-or-later
import { useCallback } from 'react';

/**
 * Abre el selector de archivos del sistema (en el celular: la galería) desde cualquier botón.
 * Crea un <input type="file"> temporal; iOS necesita que esté en el documento.
 */
export function useFilePicker(onFiles: (files: File[]) => void, accept = 'video/*') {
  return useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = true;
    input.style.display = 'none';
    input.addEventListener('change', () => {
      onFiles(Array.from(input.files ?? []));
      input.remove();
    });
    input.addEventListener('cancel', () => input.remove());
    document.body.appendChild(input);
    input.click();
  }, [onFiles, accept]);
}
