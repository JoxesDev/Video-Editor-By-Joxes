// SPDX-License-Identifier: GPL-3.0-or-later
import { useEffect, useState } from 'react';
import { ArrowLeftRight, Film, FolderOpen, Save, Settings, Share, Sparkles } from 'lucide-react';
import { Button, ChannelBadge, DesktopLayout, IconButton, MenuBar, type MenuDef } from '@/shared/ui';
import { useFilePicker } from '@/shared/hooks/useFilePicker';
import { toast } from '@/shared/lib/toast';
import { currentBuild } from '@/shared/lib/version';
import { useProjectStore } from '@/features/project';
import { closeProject, saveCheckpoint, SaveStatus, useProjectsStore } from '@/features/projects';
import { PlaybackControls, Preview, usePlaybackStore, useCanSplitSelected, nowTime } from '@/features/preview';
import { MediaLibrary, canGoToMain, clipToLayer, layerToMain, useImportMedia } from '@/features/media-library';
import { Timeline } from '@/features/timeline';
import { Inspector } from '@/features/inspector';
import { EffectLibrary, TransitionLibrary } from '@/features/effects';

interface DesktopEditorProps {
  onOpenExport: () => void;
  onOpenSettings: () => void;
  onOpenSubtitles: () => void;
  onOpenProject: () => void;
  onOpenProjectSettings: () => void;
}

/** Página de escritorio: barra de menús, medios, vista previa, propiedades y línea de tiempo ancha. */
export function DesktopEditor({ onOpenExport, onOpenSettings, onOpenSubtitles, onOpenProject, onOpenProjectSettings }: DesktopEditorProps) {
  const projectName = useProjectsStore((s) => s.name);
  const importMedia = useImportMedia();
  const openPicker = useFilePicker(importMedia, 'video/*,image/*');
  // Imagen o sticker: como capa. (Una foto para el video principal se importa como un video.)
  const openImagePicker = useFilePicker((files) => void importMedia(files, { asOverlay: true }), 'image/*');
  const openLayerPicker = useFilePicker((files) => void importMedia(files, { asOverlay: true }), 'video/*,image/*');
  const [focusKey, setFocusKey] = useState(0);
  // Panel izquierdo: medios o efectos (como las pestañas de CapCut).
  const [leftTab, setLeftTab] = useState<'media' | 'effects' | 'transitions'>('media');
  const selectedOverlayId = useProjectStore((s) => s.selectedOverlayId);
  // Agregar un texto en el cursor y enfocar su edición en el panel de propiedades.
  const addText = () => {
    useProjectStore.getState().addTextOverlay(usePlaybackStore.getState().currentTime);
    setFocusKey((k) => k + 1);
  };
  const editOverlay = (id: string) => {
    useProjectStore.getState().selectOverlay(id);
    setFocusKey((k) => k + 1);
  };
  const clips = useProjectStore((s) => s.clips);
  const selectedId = useProjectStore((s) => s.selectedClipId);
  const canUndo = useProjectStore((s) => s.past.length > 0);
  const canRedo = useProjectStore((s) => s.future.length > 0);
  const canSplit = useCanSplitSelected();
  const layerCanGoToMain = useProjectStore((s) => s.overlays.some((o) => o.id === s.selectedOverlayId && canGoToMain(o)));
  const project = useProjectStore.getState();
  const hasOverlays = useProjectStore((s) => s.overlays.length > 0);
  const isEmpty = clips.length === 0 && !hasOverlays;

  const exportVideo = () => (isEmpty ? toast('Agrega un video antes de exportar') : onOpenExport());

  // Atajos de archivo: Ctrl+I importar, Ctrl+E exportar.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
      if (!typing && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        addText();
        return;
      }
      if (!(e.ctrlKey || e.metaKey)) return;
      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        void saveCheckpoint();
      } else if (key === 'i') {
        e.preventDefault();
        openPicker();
      } else if (key === 'e') {
        e.preventDefault();
        if (useProjectStore.getState().clips.length === 0 && useProjectStore.getState().overlays.length === 0) toast('Agrega un video antes de exportar');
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
        { label: 'Mis proyectos', onSelect: () => void closeProject() },
        { label: 'Guardar', shortcut: 'Ctrl+S', onSelect: () => void saveCheckpoint() },
        { label: 'Proyecto y puntos guardados…', onSelect: onOpenProject },
        { label: 'Configuración del proyecto…', onSelect: onOpenProjectSettings },
        { label: 'Importar video o imagen…', shortcut: 'Ctrl+I', onSelect: openPicker, separatorBefore: true },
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
          onSelect: () => project.splitSelected(nowTime()),
          disabled: !canSplit,
          separatorBefore: true,
        },
        {
          label: 'Duplicar',
          shortcut: 'Ctrl+D',
          onSelect: () =>
            selectedOverlayId ? project.duplicateOverlay(selectedOverlayId) : selectedId && project.duplicateClip(selectedId),
          disabled: !selectedId && !selectedOverlayId,
        },
        {
          label: selectedId ? 'Pasar a capa' : 'Pasar al video principal',
          onSelect: () => (selectedOverlayId ? layerToMain(selectedOverlayId) : selectedId && clipToLayer(selectedId)),
          disabled: !selectedId && !layerCanGoToMain,
        },
        {
          label: 'Eliminar',
          shortcut: 'Supr',
          onSelect: () =>
            selectedOverlayId ? project.deleteOverlay(selectedOverlayId) : selectedId && project.deleteClip(selectedId),
          disabled: !selectedId && !selectedOverlayId,
        },
        {
          label: 'Quitar selección',
          shortcut: 'Esc',
          onSelect: () => {
            project.selectClip(null);
            project.selectOverlay(null);
          },
          disabled: !selectedId && !selectedOverlayId,
        },
      ],
    },
    {
      label: 'Insertar',
      items: [
        { label: 'Texto', shortcut: 'T', onSelect: addText },
        { label: 'Imagen o sticker como capa…', onSelect: openImagePicker },
        { label: 'Video como capa…', onSelect: openLayerPicker },
        { label: 'Efecto…', onSelect: () => setLeftTab('effects') },
        { label: 'Subtítulos automáticos…', onSelect: onOpenSubtitles },
        { label: 'Video o imagen al video principal…', onSelect: openPicker, separatorBefore: true },
      ],
    },
  ];

  return (
    <DesktopLayout
      topbar={
        <>
          <IconButton label="Mis proyectos" icon={<FolderOpen size={18} />} onClick={() => void closeProject()} />
          <span className="desk__brand">
            Video Editor <ChannelBadge /> <span className="muted">v{currentBuild.version}</span>
          </span>
          <MenuBar menus={menus} />
          <span className="desk__spacer" />
          <button className="desk__project" onClick={onOpenProject} title="Proyecto y puntos guardados">
            {projectName} <SaveStatus compact />
          </button>
          <IconButton label="Guardar (Ctrl+S)" icon={<Save size={18} />} onClick={() => void saveCheckpoint()} />
          <IconButton label="Ajustes" icon={<Settings size={18} />} onClick={onOpenSettings} />
          <Button variant="primary" onClick={exportVideo}>
            <Share size={16} /> Exportar
          </Button>
        </>
      }
      left={
        <div className="desk-panel">
          <div className="desk-tabs" role="tablist" aria-label="Biblioteca">
            <button
              role="tab"
              aria-selected={leftTab === 'media'}
              className={`desk-tabs__tab ${leftTab === 'media' ? 'is-active' : ''}`}
              onClick={() => setLeftTab('media')}
            >
              <Film size={16} /> Medios
            </button>
            <button
              role="tab"
              aria-selected={leftTab === 'effects'}
              className={`desk-tabs__tab ${leftTab === 'effects' ? 'is-active' : ''}`}
              onClick={() => setLeftTab('effects')}
            >
              <Sparkles size={16} /> Efectos
            </button>
            <button
              role="tab"
              aria-selected={leftTab === 'transitions'}
              className={`desk-tabs__tab ${leftTab === 'transitions' ? 'is-active' : ''}`}
              onClick={() => setLeftTab('transitions')}
            >
              <ArrowLeftRight size={16} /> Transiciones
            </button>
          </div>
          {leftTab === 'media' ? <MediaLibrary /> : leftTab === 'effects' ? <EffectLibrary /> : <TransitionLibrary />}
        </div>
      }
      center={
        <div className="desk-preview">
          <Preview onEditOverlay={editOverlay} />
          <PlaybackControls onOpenProjectSettings={onOpenProjectSettings} />
        </div>
      }
      right={<Inspector focusKey={focusKey} />}
      timeline={
        <Timeline variant="desktop" onAddText={addText} onAddImage={openImagePicker} onAddEffect={() => setLeftTab('effects')} />
      }
    />
  );
}
