// SPDX-License-Identifier: GPL-3.0-or-later
import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { FileWarning } from 'lucide-react';
import { useProjectStore } from '@/features/project';
import { useFilePicker } from '@/shared/hooks/useFilePicker';
import { Button, Sheet } from '@/shared/ui';
import { toast } from '@/shared/lib/toast';
import { expectedSize, relinkMedia } from '../session';

const ACCEPT = { video: 'video/*', image: 'image/*', audio: 'audio/*' } as const;

/**
 * Aviso cuando al proyecto le faltan archivos (se importó en modo ligero, o se borraron):
 * deja buscarlos uno por uno, o elegir varios y reconocerlos por nombre y tamaño.
 */
export function MissingMediaBanner() {
  const missing = useProjectStore(useShallow((s) => s.media.filter((m) => m.status === 'missing')));
  const [open, setOpen] = useState(false);

  const pickMany = useFilePicker((files) => {
    let linked = 0;
    for (const m of useProjectStore.getState().media.filter((x) => x.status === 'missing')) {
      const size = expectedSize(m.id);
      const match =
        files.find((f) => f.name === m.name && f.size === size) ??
        files.find((f) => f.size === size) ??
        files.find((f) => f.name === m.name);
      if (match) {
        void relinkMedia(m.id, match);
        linked++;
      }
    }
    if (!linked) toast('Ningún archivo coincide con los que faltan');
  }, 'video/*,image/*,audio/*');

  if (missing.length === 0) return null;

  return (
    <>
      <button className="missing-banner" onClick={() => setOpen(true)}>
        <FileWarning size={16} />
        {missing.length > 1 ? `Faltan ${missing.length} archivos` : 'Falta 1 archivo'}
      </button>
      <Sheet title="Archivos que faltan" open={open} onClose={() => setOpen(false)}>
        <p className="muted">
          Este proyecto usa archivos que no están en este dispositivo. Búscalos para seguir editando; si eliges
          varios a la vez, se reconocen por su nombre y tamaño.
        </p>
        <div className="chips" style={{ margin: '10px 0' }}>
          <Button variant="primary" onClick={pickMany}>
            Elegir varios archivos
          </Button>
        </div>
        <ul className="missing-list">
          {missing.map((m) => (
            <li key={m.id}>
              <span className="missing-list__name">{m.name}</span>
              <Button
                // El selector se abre dentro del mismo toque (iOS no lo abre si se demora).
                onClick={() => pickFile(ACCEPT[m.kind], (file) => void relinkMedia(m.id, file))}
              >
                Buscar
              </Button>
            </li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}

function pickFile(accept: string, onFile: (file: File) => void): void {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  input.style.display = 'none';
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (file) onFile(file);
    input.remove();
  });
  input.addEventListener('cancel', () => input.remove());
  document.body.appendChild(input);
  input.click();
}
