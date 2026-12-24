// SPDX-License-Identifier: GPL-3.0-or-later
import { useState, type ReactNode } from 'react';
import { ChevronRight, History, SlidersHorizontal } from 'lucide-react';
import { SubtitlesPanel } from '@/features/subtitles';
import { InstallGuide, isInstalled, useInstallStore } from '@/features/install';
import { EditorLayout, RotateDeviceOverlay, Sheet, Toaster } from '@/shared/ui';
import { useIsPhonePortrait } from '@/shared/hooks/useOrientation';
import { useFullscreen } from '@/shared/hooks/useFullscreen';
import { useAppHeight } from '@/shared/hooks/useAppHeight';
import { useNotchSide } from '@/shared/hooks/useNotchSide';
import { useIsDesktop } from '@/shared/hooks/useIsDesktop';
import { BackgroundLibrary, MediaLibrary } from '@/features/media-library';
import { AspectButton, Preview, ProjectSettings } from '@/features/preview';
import { Timeline } from '@/features/timeline';
import { ActionPanel } from '@/features/toolbox';
import { ChannelPicker, UpdateBanner, VersionBadge, WhatsNew } from '@/features/app-update';
import { ExportPanel, useExportStore } from '@/features/export';
import { ClipSectionBody, clipSectionLabel, type ClipSectionId } from '@/features/effects';
import { AudioSectionBody, audioSectionLabel, type AudioSectionId } from '@/features/audio-track';
import { OverlaySectionPanel, overlayItems, type OverlaySectionId } from '@/features/overlays';
import { overlayLabel, useProjectStore } from '@/features/project';
import { MissingMediaBanner, ProjectPanel, ProjectsHome, useProjectsStore } from '@/features/projects';
import { EditorRail } from './EditorRail';
import { DesktopEditor } from './DesktopEditor';

type OpenSheet = 'library' | 'layerBackgrounds' | 'settings' | 'export' | 'overlay' | 'clip' | 'audio' | 'subtitles' | 'project' | 'projectSettings' | null;

/** "Página" del atomic design: ensambla las features sobre el template. */
export function App() {
  useAppHeight();
  useNotchSide();
  const isDesktop = useIsDesktop();
  const isPhonePortrait = useIsPhonePortrait();
  const fullscreen = useFullscreen();
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const exporting = useExportStore((s) => s.status === 'exporting');
  const [editingOverlay, setEditingOverlay] = useState<{ id: string; fresh: boolean; section: OverlaySectionId | 'text' } | null>(null);
  const editedOverlay = useProjectStore((s) => s.overlays.find((o) => o.id === editingOverlay?.id));
  // Celular: el contenido del texto, o el ajuste de una función, se abre en una hoja lateral
  // (la lista de funciones está en el panel de herramientas).
  const editOverlay = (id: string, section: OverlaySectionId | 'text' = 'text') => {
    const project = useProjectStore.getState();
    const isNew = project.past.length > 0 && !project.past.at(-1)!.overlays.some((o) => o.id === id);
    project.selectOverlay(id);
    const kind = project.overlays.find((o) => o.id === id)?.kind;
    // Una imagen o un video no tienen texto: «editar» abre su tamaño (un efecto, su intensidad).
    const fallback = kind === 'effect' ? 'intensity' : 'size';
    setEditingOverlay({ id, fresh: isNew, section: kind !== 'text' && section === 'text' ? fallback : section });
    setSheet('overlay');
  };
  const sectionLabel = editedOverlay && editingOverlay && editingOverlay.section !== 'text'
    ? overlayItems(editedOverlay).find((i) => i.id === editingOverlay.section)?.label
    : undefined;
  // Celular: el ajuste de una función de un clip (la lista está en el panel de herramientas).
  const [editingClip, setEditingClip] = useState<{ id: string; section: ClipSectionId } | null>(null);
  const editClip = (id: string, section: ClipSectionId) => {
    setEditingClip({ id, section });
    setSheet('clip');
  };
  // Celular: lo mismo para un clip de la pista de audio.
  const [editingAudio, setEditingAudio] = useState<{ id: string; section: AudioSectionId } | null>(null);
  const editAudio = (id: string, section: AudioSectionId) => {
    setEditingAudio({ id, section });
    setSheet('audio');
  };
  const close = () => setSheet(null);
  const currentProject = useProjectsStore((s) => s.currentId);
  const projectName = useProjectsStore((s) => s.name);
  const closing = useProjectsStore((s) => s.closing);

  return (
    <>
      {/* Sin proyecto abierto: "Mis proyectos". Con proyecto: el editor (computador y celular
          tienen distribuciones distintas). */}
      {!currentProject ? (
        <ProjectsHome onOpenSettings={() => setSheet('settings')} />
      ) : isDesktop ? (
        <DesktopEditor
          onOpenExport={() => setSheet('export')}
          onOpenSettings={() => setSheet('settings')}
          onOpenSubtitles={() => setSheet('subtitles')}
          onOpenProject={() => setSheet('project')}
          onOpenProjectSettings={() => setSheet('projectSettings')}
        />
      ) : (
        <EditorLayout
          rail={<EditorRail onOpenSettings={() => setSheet('settings')} onOpenProject={() => setSheet('project')} />}
          preview={
            <>
              <Preview onEditOverlay={editOverlay} />
              <AspectButton className="aspect-btn--corner" onClick={() => setSheet('projectSettings')} />
            </>
          }
          panel={
            <ActionPanel
              onOpenLibrary={() => setSheet('library')}
              onOpenLayerBackgrounds={() => setSheet('layerBackgrounds')}
              onOpenExport={() => setSheet('export')}
              onOpenSubtitles={() => setSheet('subtitles')}
              onEditOverlay={editOverlay}
              onEditClip={editClip}
              onEditAudio={editAudio}
            />
          }
          timeline={<Timeline />}
        />
      )}

      <Sheet
        title={sectionLabel ?? `Texto${editedOverlay ? ` · ${overlayLabel(editedOverlay)}` : ''}`}
        open={sheet === 'overlay' && !!editedOverlay}
        onClose={close}
        live
      >
        {editingOverlay && (
          <OverlaySectionPanel
            overlayId={editingOverlay.id}
            section={editingOverlay.section}
            autoFocus={editingOverlay.fresh}
          />
        )}
      </Sheet>
      <Sheet
        title={editingClip ? clipSectionLabel(editingClip.section) : 'Clip'}
        open={sheet === 'clip' && !!editingClip}
        onClose={close}
        live
      >
        {editingClip && <ClipSectionBody clipId={editingClip.id} section={editingClip.section} />}
      </Sheet>
      <Sheet
        title={editingAudio ? audioSectionLabel(editingAudio.section) : 'Audio'}
        open={sheet === 'audio' && !!editingAudio}
        onClose={close}
        live
      >
        {editingAudio && <AudioSectionBody audioId={editingAudio.id} section={editingAudio.section} />}
      </Sheet>
      <Sheet title="Medios" open={sheet === 'library'} onClose={close}>
        {/* En el celular, los fondos como capa se agregan desde «Capa». */}
        <MediaLibrary onAdded={close} backgroundTarget="main" />
      </Sheet>
      <Sheet title="Fondo como capa" open={sheet === 'layerBackgrounds'} onClose={close}>
        <BackgroundLibrary target="overlay" onAdded={close} />
      </Sheet>
      {/* Mientras exporta no se puede cerrar: hay que cancelar */}
      <Sheet
        title="Exportar"
        open={sheet === 'export'}
        onClose={() => {
          if (exporting) return;
          // El archivo exportado ocupa mucha memoria: se libera al cerrar (ya se guardó o compartió).
          useExportStore.getState().reset();
          close();
        }}
      >
        <ExportPanel />
      </Sheet>
      {currentProject && <MissingMediaBanner />}
      <Sheet title={projectName || 'Proyecto'} open={sheet === 'project' && !!currentProject} onClose={close}>
        <ProjectPanel />
      </Sheet>
      {closing && (
        <div className="busy-overlay" role="status">
          <span className="busy-overlay__spinner" />
          Terminando de guardar los archivos…
        </div>
      )}
      <Sheet title="Configuración del proyecto" open={sheet === 'projectSettings' && !!currentProject} onClose={close} live>
        <ProjectSettings />
      </Sheet>
      <Sheet title="Subtítulos automáticos" open={sheet === 'subtitles'} onClose={close}>
        <SubtitlesPanel />
      </Sheet>
      <Sheet title="Ajustes" open={sheet === 'settings'} onClose={close}>
        {currentProject && (
          <>
            <h3 className="sheet__section">Proyecto abierto</h3>
            <div className="link-rows">
              <LinkRow
                icon={<SlidersHorizontal size={20} />}
                title="Configuración del proyecto"
                detail="Formato y ajuste del video"
                onClick={() => setSheet('projectSettings')}
              />
              <LinkRow
                icon={<History size={20} />}
                title={projectName}
                detail="Nombre, puntos guardados y exportar .proyect"
                onClick={() => setSheet('project')}
              />
            </div>
          </>
        )}
        <h3 className="sheet__section">Versión</h3>
        <VersionBadge />
        <h3 className="sheet__section">Novedades de esta versión</h3>
        <WhatsNew />
        <h3 className="sheet__section">Canal</h3>
        <ChannelPicker />
        <h3 className="sheet__section">App</h3>
        {isInstalled() ? (
          <p className="muted">Estás usando la app instalada.</p>
        ) : (
          <button
            className="chip"
            onClick={() => {
              close();
              useInstallStore.getState().show();
            }}
          >
            Cómo instalar la app
          </button>
        )}
        <h3 className="sheet__section">Pantalla</h3>
        {fullscreen.supported && (
          <button className="chip" onClick={fullscreen.toggle} style={{ marginBottom: 8 }}>
            {fullscreen.isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
          </button>
        )}
        <ScreenInfo />
        <h3 className="sheet__section">Código</h3>
        <p className="muted">
          Código abierto bajo licencia GPL-3.0.{' '}
          <a href="https://github.com/JoxesDev/Video-Editor-By-Joxes" target="_blank" rel="noreferrer">
            Ver en GitHub
          </a>
        </p>
      </Sheet>

      <UpdateBanner />
      <Toaster />
      {!isDesktop && isPhonePortrait && (
        <RotateDeviceOverlay canFullscreen={fullscreen.supported} onFullscreen={fullscreen.toggle} />
      )}
      <InstallGuide />
    </>
  );
}

/** Fila de Ajustes que abre otro panel. */
function LinkRow({ icon, title, detail, onClick }: { icon: ReactNode; title: string; detail: string; onClick: () => void }) {
  return (
    <button className="link-row" onClick={onClick}>
      {icon}
      <span className="link-row__text">
        <strong>{title}</strong>
        <span className="muted">{detail}</span>
      </span>
      <ChevronRight size={18} />
    </button>
  );
}

/** Datos de la pantalla para diagnosticar problemas de diseño en distintos teléfonos. */
function ScreenInfo() {
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches;
  const vv = window.visualViewport;
  return (
    <p className="muted screen-info">
      Ventana {window.innerWidth}×{window.innerHeight} · visible {Math.round(vv?.width ?? 0)}×
      {Math.round(vv?.height ?? 0)} · documento {document.documentElement.offsetHeight} · pantalla{' '}
      {screen.width}×{screen.height} ·{' '}
      {standalone ? 'app instalada' : 'navegador'}
    </p>
  );
}
