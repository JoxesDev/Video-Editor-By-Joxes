// SPDX-License-Identifier: GPL-3.0-or-later
import { Maximize, Minimize, Redo2, Settings, Undo2 } from 'lucide-react';
import { ChannelBadge, IconButton } from '@/shared/ui';
import { useFullscreen } from '@/shared/hooks/useFullscreen';
import { useProjectStore } from '@/features/project';

interface EditorRailProps {
  onOpenSettings: () => void;
}

/** Columna de íconos a la izquierda: deshacer, rehacer, pantalla completa y ajustes. */
export function EditorRail({ onOpenSettings }: EditorRailProps) {
  const canUndo = useProjectStore((s) => s.past.length > 0);
  const canRedo = useProjectStore((s) => s.future.length > 0);
  const { undo, redo } = useProjectStore.getState();
  const fullscreen = useFullscreen();

  return (
    <nav className="rail" aria-label="Edición">
      <ChannelBadge className="rail__badge" />
      <IconButton label="Deshacer" icon={<Undo2 size={26} />} disabled={!canUndo} onClick={undo} />
      <IconButton label="Rehacer" icon={<Redo2 size={26} />} disabled={!canRedo} onClick={redo} />
      {fullscreen.supported && (
        <IconButton
          label={fullscreen.isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
          icon={fullscreen.isFullscreen ? <Minimize size={26} /> : <Maximize size={26} />}
          onClick={fullscreen.toggle}
        />
      )}
      <IconButton label="Ajustes" icon={<Settings size={26} />} onClick={onOpenSettings} />
    </nav>
  );
}
