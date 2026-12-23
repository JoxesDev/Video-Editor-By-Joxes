// SPDX-License-Identifier: GPL-3.0-or-later
import { useState } from 'react';
import { Copy, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui';
import { toast } from '@/shared/lib/toast';
import { deleteProject, duplicateProject, renameProject } from '../storage/repo';
import type { ProjectMeta } from '../lib/format';
import { formatBytes } from '../lib/labels';
import { ExportProjectButtons } from './ExportProjectButtons';

interface ProjectActionsProps {
  project: ProjectMeta;
  /** Algo cambió (nombre): actualizar la lista sin cerrar. */
  onChanged: () => void;
  onClose: () => void;
}

/** Opciones de un proyecto en "Mis proyectos": renombrar, duplicar, exportar, borrar. */
export function ProjectActions({ project, onChanged, onClose }: ProjectActionsProps) {
  const [name, setName] = useState(project.name);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const saveName = async () => {
    const trimmed = name.trim();
    if (!trimmed || trimmed === project.name) return setName(project.name);
    await renameProject(project.id, trimmed);
    onChanged();
  };

  return (
    <div className="project-actions">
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

      <h3 className="sheet__section">Proyecto</h3>
      <div className="chips">
        <Button
          onClick={async () => {
            await duplicateProject(project.id);
            toast('Proyecto duplicado');
            onClose();
          }}
        >
          <Copy size={16} /> Duplicar
        </Button>
      </div>

      <h3 className="sheet__section">Exportar proyecto (.proyect)</h3>
      <ExportProjectButtons projectId={project.id} size={project.size} />

      <h3 className="sheet__section">Borrar</h3>
      {confirmDelete ? (
        <div className="project-actions__confirm">
          <p>
            ¿Borrar «{project.name}»? No se puede deshacer. Los videos que no use otro proyecto se borran del
            almacenamiento ({formatBytes(project.size)} como máximo).
          </p>
          <div className="chips">
            <Button onClick={() => setConfirmDelete(false)}>Cancelar</Button>
            <Button
              className="btn--danger"
              onClick={async () => {
                await deleteProject(project.id);
                toast('Proyecto borrado');
                onClose();
              }}
            >
              <Trash2 size={16} /> Sí, borrar
            </Button>
          </div>
        </div>
      ) : (
        <Button className="btn--danger" onClick={() => setConfirmDelete(true)}>
          <Trash2 size={16} /> Borrar proyecto
        </Button>
      )}
    </div>
  );
}
