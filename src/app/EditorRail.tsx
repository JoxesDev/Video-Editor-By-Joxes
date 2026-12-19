// SPDX-License-Identifier: GPL-3.0-or-later
import { FolderOpen, Redo2, Save, Settings, Undo2 } from 'lucide-react';
import { ChannelBadge, IconButton } from '@/shared/ui';
import { useProjectStore } from '@/features/project';
import { closeProject, saveCheckpoint, SaveStatus } from '@/features/projects';

interface EditorRailProps {
  onOpenSettings: () => void;
  /** Panel del proyecto (nombre, puntos guardados, exportar .proyect). */
  onOpenProject: () => void;
}

/**
 * Columna de íconos a la izquierda: mis proyectos, guardar, deshacer, rehacer y ajustes
 * (pantalla completa está en Ajustes: en el celular no caben más botones). Tocar el estado
 * del guardado, en la esquina de Guardar, abre el panel del proyecto.
 */
export function EditorRail({ onOpenSettings, onOpenProject }: EditorRailProps) {
  const canUndo = useProjectStore((s) => s.past.length > 0);
  const canRedo = useProjectStore((s) => s.future.length > 0);
  const { undo, redo } = useProjectStore.getState();

  return (
    <nav className="rail" aria-label="Edición">
      <ChannelBadge className="rail__badge" />
      <IconButton label="Mis proyectos" icon={<FolderOpen size={26} />} onClick={() => void closeProject()} />
      <div className="rail__save">
        <IconButton label="Guardar" icon={<Save size={26} />} onClick={() => void saveCheckpoint()} />
        {/* Estado del guardado sobre la esquina del botón; tocarlo abre el panel del proyecto. */}
        <button className="rail__status" onClick={onOpenProject} aria-label="Proyecto y puntos guardados">
          <SaveStatus compact />
        </button>
      </div>
      <IconButton label="Deshacer" icon={<Undo2 size={26} />} disabled={!canUndo} onClick={undo} />
      <IconButton label="Rehacer" icon={<Redo2 size={26} />} disabled={!canRedo} onClick={redo} />
      <IconButton label="Ajustes" icon={<Settings size={26} />} onClick={onOpenSettings} />
    </nav>
  );
}
