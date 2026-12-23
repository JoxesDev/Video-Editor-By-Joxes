// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useState } from 'react';
import { History, Save } from 'lucide-react';
import { Button } from '@/shared/ui';
import { useProjectStore } from '@/features/project';
import { getMeta, listCheckpoints, renameProject } from '../storage/repo';
import type { Checkpoint } from '../lib/format';
import { formatDuration, formatWhen } from '../lib/labels';
import { flush, restoreCheckpoint, saveCheckpoint, setCurrentName, useProjectsStore } from '../session';
import { ExportProjectButtons } from './ExportProjectButtons';
import { SaveStatus } from './SaveStatus';

/** Panel del proyecto abierto: nombre, Guardar, puntos guardados y exportar .proyect. */
export function ProjectPanel() {
  const id = useProjectsStore((s) => s.currentId);
  const currentName = useProjectsStore((s) => s.name);
  const [name, setName] = useState(currentName);
  const [checkpoints, setCheckpoints] = useState<Checkpoint[]>([]);
  const [confirm, setConfirm] = useState<string | null>(null);
  const [size, setSize] = useState(0);
  const mediaCount = useProjectStore((s) => s.media.length);

  const refresh = async () => {
    if (!id) return;
    setCheckpoints(await listCheckpoints(id));
    setSize((await getMeta(id))?.size ?? 0);
  };
  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, mediaCount]);

  if (!id) return null;

  const saveName = async () => {
    const trimmed = name.trim();
    if (!trimmed || trimmed === currentName) return setName(currentName);
    await renameProject(id, trimmed);
    setCurrentName(trimmed);
  };

  return (
    <div className="project-panel">
      <h3 className="sheet__section">Nombre</h3>
      <input
        className="text-input"
        value={name}
        maxLength={80}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => void saveName()}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        aria-label="Nombre del proyecto"
      />

      <h3 className="sheet__section">Guardado</h3>
      <p className="muted">Los cambios se guardan solos. «Guardar» además crea un punto al que puedes volver.</p>
      <div className="chips project-panel__save">
        <Button
          variant="primary"
          onClick={async () => {
            await saveCheckpoint();
            await refresh();
          }}
        >
          <Save size={16} /> Guardar
        </Button>
        <SaveStatus />
      </div>

      <h3 className="sheet__section">Puntos guardados</h3>
      {checkpoints.length === 0 ? (
        <p className="muted">Todavía no hay. Toca «Guardar» para crear uno.</p>
      ) : (
        <ul className="checkpoints">
          {checkpoints.map((c) => (
            <li key={c.id} className="checkpoint">
              <History size={16} />
              <span className="checkpoint__label">
                {c.label}
                <span className="muted">
                  {' '}
                  · {formatWhen(c.createdAt)}
                  {c.duration > 0 ? ` · ${formatDuration(c.duration)}` : ''}
                </span>
              </span>
              {confirm === c.id ? (
                <>
                  <Button onClick={() => setConfirm(null)}>No</Button>
                  <Button
                    variant="primary"
                    onClick={async () => {
                      setConfirm(null);
                      await restoreCheckpoint(c);
                      await refresh();
                    }}
                  >
                    Volver a este
                  </Button>
                </>
              ) : (
                <Button onClick={() => setConfirm(c.id)}>Restaurar</Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <h3 className="sheet__section">Exportar proyecto (.proyect)</h3>
      <ExportProjectButtons projectId={id} size={size} beforeExport={flush} />
    </div>
  );
}
