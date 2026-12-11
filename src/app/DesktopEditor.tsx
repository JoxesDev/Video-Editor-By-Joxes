// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect } from 'react';
import { Settings, Share } from 'lucide-react';
import { Button, ChannelBadge, DesktopLayout, IconButton, MenuBar, type MenuDef } from '@/shared/ui';
import { useFilePicker } from '@/shared/hooks/useFilePicker';
import { toast } from '@/shared/lib/toast';
import { currentBuild } from '@/shared/lib/version';
import { findSplitTarget, layoutClips, useProjectStore } from '@/features/project';
import { PlaybackControls, Preview, usePlaybackStore } from '@/features/preview';
import { MediaLibrary, useImportMedia } from '@/features/media-library';
import { Timeline } from '@/features/timeline';
import { Inspector } from '@/features/inspector';

interface DesktopEditorProps {
  onOpenExport: () => void;
  onOpenSettings: () => void;
}

/** Página de escritorio: barra de menús, medios, vista previa, propiedades y línea de tiempo ancha. */
export function DesktopEditor({ onOpenExport, onOpenSettings }: DesktopEditorProps) {
  const openPicker = useFilePicker(useImportMedia());
  const clips = useProjectStore((s) => s.clips);
  const selectedId = useProjectStore((s) => s.selectedClipId);
  const canUndo = useProjectStore((s) => s.past.length > 0);
  const canRedo = useProjectStore((s) => s.future.length > 0);
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const project = useProjectStore.getState();
  const isEmpty = clips.length === 0;

  const exportVideo = () => (isEmpty ? toast('Agrega un video antes de exportar') : onOpenExport());

  // Atajos de archivo: Ctrl+I importar, Ctrl+E exportar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'i') {
        e.preventDefault();
        openPicker();
      } else if (key === 'e') {
        e.preventDefault();
        if (useProjectStore.getState().clips.length === 0) toast('Agrega un video antes de exportar');
        else onOpenExport();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openPicker, onOpenExport]);

  const menus: MenuDef[] = [
    {
      label: 'Archivo',
      items: [
        { label: 'Importar video…', shortcut: 'Ctrl+I', onSelect: openPicker },
        { label: 'Exportar video…', shortcut: 'Ctrl+E', onSelect: exportVideo, disabled: isEmpty, separatorBefore: true },
        { label: 'Ajustes', onSelect: onOpenSettings, separatorBefore: true },
      ],
    },
    {
      label: 'Editar',
      items: [
        { label: 'Deshacer', shortcut: 'Ctrl+Z', onSelect: project.undo, disabled: !canUndo },
        { label: 'Rehacer', shortcut: 'Ctrl+Shift+Z', onSelect: project.redo, disabled: !canRedo },
        {
          label: 'Dividir en el cursor',
          shortcut: 'Ctrl+B',
          onSelect: () => project.splitAt(currentTime),
          disabled: !findSplitTarget(layoutClips(clips), selectedId, currentTime),
          separatorBefore: true,
        },
        {
          label: 'Duplicar clip',
          shortcut: 'Ctrl+D',
          onSelect: () => selectedId && project.duplicateClip(selectedId),
          disabled: !selectedId,
        },
        {
          label: 'Eliminar clip',
          shortcut: 'Supr',
          onSelect: () => selectedId && project.deleteClip(selectedId),
          disabled: !selectedId,
        },
        {
          label: 'Quitar selección',
          shortcut: 'Esc',
          onSelect: () => project.selectClip(null),
          disabled: !selectedId,
        },
      ],
    },
  ];

  return (
    <DesktopLayout
      topbar={
        <>
          <span className="desk__brand">
            Video Editor <ChannelBadge /> <span className="muted">v{currentBuild.version}</span>
          </span>
          <MenuBar menus={menus} />
          <span className="desk__spacer" />
          <IconButton label="Ajustes" icon={<Settings size={18} />} onClick={onOpenSettings} />
          <Button variant="primary" onClick={exportVideo}>
            <Share size={16} /> Exportar
          </Button>
        </>
      }
      left={
        <div className="desk-panel">
          <h2 className="panel-title">Medios</h2>
          <MediaLibrary />
        </div>
      }
      center={
        <div className="desk-preview">
          <Preview />
          <PlaybackControls />
        </div>
      }
      right={<Inspector />}
      timeline={<Timeline variant="desktop" />}
    />
  );
}
