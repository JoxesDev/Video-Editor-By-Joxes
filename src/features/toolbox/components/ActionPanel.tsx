// SPDX-License-Identifier: GPL-3.0-or-later
import {
  AudioLines,
  Captions,
  ChevronLeft,
  Copy,
  Film,
  Gauge,
  Layers,
  Library,
  Pause,
  Pencil,
  Play,
  Plus,
  Scissors,
  Share,
  SlidersHorizontal,
  Trash2,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { IconButton, RadialMenu } from '@/shared/ui';
import { useFilePicker } from '@/shared/hooks/useFilePicker';
import { toast } from '@/shared/lib/toast';
import { MAX_VOLUME, findSplitTarget, layoutClips, overlayKindLabel, overlayLabel, useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';
import { useImportMedia } from '@/features/media-library';
import { FilterControl, SpeedControl, TransitionControl } from '@/features/effects';
import { useToolView, type ClipToolView } from '../store';
import { AUDIO_ACCEPT } from '@/shared/lib/media';
import { AudioControls, extractAudio } from '@/features/audio-track';
import { FontPicker, OverlayFunctionList, type OverlaySectionId } from '@/features/overlays';
import { useState } from 'react';

interface ActionPanelProps {
  onOpenLibrary: () => void;
  onOpenExport: () => void;
  onOpenSubtitles: () => void;
  /** Abrir la edición de una capa: el contenido del texto ('text', por defecto) o una función. */
  onEditOverlay: (id: string, section?: OverlaySectionId | 'text') => void;
}

/**
 * Panel derecho. Sin selección: menú circular para agregar cosas al proyecto.
 * Con un clip o una capa seleccionados: sus herramientas.
 */
export function ActionPanel({ onOpenLibrary, onOpenExport, onOpenSubtitles, onEditOverlay }: ActionPanelProps) {
  const selectedId = useProjectStore((s) => s.selectedClipId);
  const selectedOverlayId = useProjectStore((s) => s.selectedOverlayId);
  const selectedAudioId = useProjectStore((s) => s.selectedAudioId);
  const player = usePlaybackStore((s) => s.player);
  const playing = usePlaybackStore((s) => s.playing);
  const isEmpty = useProjectStore((s) => s.clips.length === 0 && s.overlays.length === 0 && s.audioClips.length === 0);
  const importMedia = useImportMedia();
  const openPicker = useFilePicker(importMedia);
  // Capa: imagen, sticker o video (video sobre video).
  const openLayerPicker = useFilePicker((files) => void importMedia(files, { asOverlay: true }), 'image/*,video/*');
  // Solo audio: si se aceptan videos, iOS muestra fotos/cámara en vez de los archivos de música.
  // (El sonido de un video se saca con "Extraer audio" en el clip.)
  const openAudioPicker = useFilePicker((files) => void importMedia(files, { asAudio: true }), AUDIO_ACCEPT);

  const addText = () => {
    const id = useProjectStore.getState().addTextOverlay(usePlaybackStore.getState().currentTime);
    onEditOverlay(id);
  };

  return (
    <div className="action-panel">
      <IconButton
        className="action-panel__export"
        variant="round"
        size="lg"
        label="Exportar"
        icon={<Share size={26} />}
        onClick={() => (isEmpty ? toast('Agrega un video antes de exportar') : onOpenExport())}
      />

      <div className="action-panel__body">
        {selectedOverlayId ? (
          <OverlayTools overlayId={selectedOverlayId} onEdit={(section) => onEditOverlay(selectedOverlayId, section)} />
        ) : selectedAudioId ? (
          <AudioTools audioId={selectedAudioId} />
        ) : selectedId ? (
          <ClipTools clipId={selectedId} />
        ) : (
          <RadialMenu
            top={{ label: 'Medios', icon: <Film size={30} />, onClick: onOpenLibrary }}
            left={{ label: 'Capa', icon: <Layers size={30} />, onClick: openLayerPicker }}
            right={{ label: 'Audio', icon: <AudioLines size={30} />, onClick: openAudioPicker }}
            bottom={{ label: 'Texto', icon: <Type size={30} />, onClick: addText }}
            center={{ label: 'Agregar video', icon: <Plus size={44} strokeWidth={2.5} />, onClick: openPicker }}
          />
        )}
      </div>

      <IconButton
        className="action-panel__library"
        variant="round"
        label="Biblioteca de medios"
        icon={<Library size={24} />}
        onClick={onOpenLibrary}
      />
      <IconButton
        className="action-panel__subs"
        variant="round"
        label="Subtítulos automáticos"
        icon={<Captions size={24} />}
        onClick={() => (isEmpty ? toast('Agrega un video con voz primero') : onOpenSubtitles())}
      />
      <IconButton
        className="action-panel__play"
        variant="round"
        size="lg"
        label={playing ? 'Pausa' : 'Reproducir'}
        icon={playing ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" />}
        disabled={!player || isEmpty}
        onClick={() => player?.toggle()}
      />
    </div>
  );
}

/**
 * Herramientas de la capa seleccionada (texto, imagen o video), como en KineMaster: arriba las acciones
 * y debajo la lista de funciones; cada una abre su ajuste en la hoja lateral. «Editar» solo
 * cambia lo que dice el texto. La fuente se elige en su propia ventana.
 */
function OverlayTools({ overlayId, onEdit }: { overlayId: string; onEdit: (section: OverlaySectionId | 'text') => void }) {
  const overlay = useProjectStore((s) => s.overlays.find((o) => o.id === overlayId));
  const { duplicateOverlay, deleteOverlay, updateOverlay } = useProjectStore.getState();
  const [fontsOpen, setFontsOpen] = useState(false);
  if (!overlay) return null;

  return (
    <div className="clip-tools overlay-tools">
      <p className="clip-tools__title">
        {overlayKindLabel(overlay)} · <span className="muted">{overlayLabel(overlay)}</span>
      </p>
      <div className="overlay-tools__actions">
        {overlay.kind === 'text' && (
          <button className="tool tool--row" onClick={() => onEdit('text')}>
            <Pencil size={18} />
            <span>Editar</span>
          </button>
        )}
        <button className="tool tool--row" onClick={() => duplicateOverlay(overlayId)} aria-label="Duplicar">
          <Copy size={18} />
          <span>Duplicar</span>
        </button>
        <button className="tool tool--row tool--danger" onClick={() => deleteOverlay(overlayId)} aria-label="Eliminar">
          <Trash2 size={18} />
          <span>Eliminar</span>
        </button>
      </div>
      <div className="overlay-tools__list">
        <OverlayFunctionList
          overlay={overlay}
          compact
          onOpen={(id) => (id === 'font' ? setFontsOpen(true) : onEdit(id))}
        />
      </div>
      {fontsOpen && overlay.kind === 'text' && (
        <FontPicker
          sample={overlay.text}
          value={overlay.font}
          onPick={(font) => updateOverlay(overlayId, { font })}
          onClose={() => setFontsOpen(false)}
        />
      )}
    </div>
  );
}

/** Herramientas del clip seleccionado. */
function ClipTools({ clipId }: { clipId: string }) {
  const toolView = useToolView();
  const view = toolView.clipId === clipId ? toolView.view : 'main';
  const setView = (v: ClipToolView) => toolView.open(v, clipId);
  const clips = useProjectStore((s) => s.clips);
  const { splitAt, deleteClip, duplicateClip } = useProjectStore.getState();
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const canSplit = !!findSplitTarget(layoutClips(clips), clipId, currentTime);
  const clip = clips.find((c) => c.id === clipId);
  const volume = clip?.volume ?? 1;
  const speed = clip?.speed ?? 1;

  // Al seleccionar otro clip se vuelve a la vista principal.
  if (view === 'volume') return <VolumeTool clipId={clipId} onBack={() => setView('main')} />;
  if (view === 'speed')
    return (
      <SubTool title="Velocidad" onBack={() => setView('main')}>
        <SpeedControl clipId={clipId} />
      </SubTool>
    );
  if (view === 'transition')
    return (
      <SubTool title="Transición" onBack={() => setView('main')}>
        <TransitionControl clipId={clipId} />
      </SubTool>
    );
  if (view === 'filter')
    return (
      <SubTool title="Filtros" onBack={() => setView('main')}>
        <FilterControl clipId={clipId} compact />
      </SubTool>
    );

  return (
    <div className="clip-tools">
      <p className="clip-tools__title">Clip</p>
      <div className="clip-tools__grid clip-tools__grid--3">
        <button className="tool" disabled={!canSplit} onClick={() => splitAt(currentTime)}>
          <Scissors size={26} />
          <span>Dividir</span>
        </button>
        <button className="tool" onClick={() => setView('volume')}>
          {volume === 0 ? <VolumeX size={26} /> : <Volume2 size={26} />}
          <span className="tool__text">
            <span>Volumen</span>
            <small className="tool__value">{Math.round(volume * 100)}%</small>
          </span>
        </button>
        <button className="tool" onClick={() => setView('speed')}>
          <Gauge size={26} />
          <span className="tool__text">
            <span>Velocidad</span>
            <small className="tool__value">{speed}x</small>
          </span>
        </button>
        <button className="tool" onClick={() => setView('filter')}>
          <SlidersHorizontal size={26} />
          <span>Filtros</span>
        </button>
        <button className="tool" onClick={() => duplicateClip(clipId)}>
          <Copy size={26} />
          <span>Duplicar</span>
        </button>
        <button className="tool tool--danger" onClick={() => deleteClip(clipId)}>
          <Trash2 size={26} />
          <span>Eliminar</span>
        </button>
      </div>
      <p className="clip-tools__hint">Arrastra los bordes celestes para recortar</p>
    </div>
  );
}

/** Herramientas de un clip de la pista de audio. */
function AudioTools({ audioId }: { audioId: string }) {
  const toolView = useToolView();
  const view = toolView.clipId === audioId ? toolView.view : 'main';
  const a = useProjectStore((s) => s.audioClips.find((x) => x.id === audioId));
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const { splitAudioAt, duplicateAudio, deleteAudio } = useProjectStore.getState();
  if (!a) return null;
  const canSplit = currentTime > a.start + 0.2 && currentTime < a.start + (a.out - a.in) - 0.2;

  if (view === 'volume')
    return (
      <SubTool title="Volumen y fundidos" onBack={() => toolView.open('main', audioId)}>
        <AudioControls audioId={audioId} />
      </SubTool>
    );

  return (
    <div className="clip-tools">
      <p className="clip-tools__title">Audio</p>
      <div className="clip-tools__grid clip-tools__grid--3">
        <button className="tool" disabled={!canSplit} onClick={() => splitAudioAt(audioId, currentTime)}>
          <Scissors size={26} />
          <span>Dividir</span>
        </button>
        <button className="tool" onClick={() => toolView.open('volume', audioId)}>
          <Volume2 size={26} />
          <span className="tool__text">
            <span>Volumen</span>
            <small className="tool__value">{Math.round(a.volume * 100)}%</small>
          </span>
        </button>
        <button className="tool" onClick={() => duplicateAudio(audioId)}>
          <Copy size={26} />
          <span>Duplicar</span>
        </button>
        <button className="tool tool--danger" onClick={() => deleteAudio(audioId)}>
          <Trash2 size={26} />
          <span>Eliminar</span>
        </button>
      </div>
    </div>
  );
}

/** Panel secundario con título y botón para volver. */
function SubTool({ title, onBack, children }: { title: string; onBack: () => void; children: React.ReactNode }) {
  return (
    <div className="clip-tools sub-tool">
      <div className="volume-tool__header">
        <IconButton label="Volver" icon={<ChevronLeft size={22} />} onClick={onBack} />
        <p className="clip-tools__title">{title}</p>
      </div>
      <div className="sub-tool__body">{children}</div>
    </div>
  );
}

/** Volumen del audio original del clip: 0–200 %, silenciar y volver a 100 %. */
function VolumeTool({ clipId, onBack }: { clipId: string; onBack: () => void }) {
  const clip = useProjectStore((s) => s.clips.find((c) => c.id === clipId));
  const hasAudio = useProjectStore(
    (s) => s.media.find((m) => m.id === clip?.mediaId)?.info?.hasAudio ?? false,
  );
  const { beginEdit, setClipVolumeLive } = useProjectStore.getState();
  if (!clip) return null;

  const set = (v: number) => {
    beginEdit();
    setClipVolumeLive(clipId, v);
  };

  return (
    <div className="clip-tools volume-tool">
      <div className="volume-tool__header">
        <IconButton label="Volver" icon={<ChevronLeft size={22} />} onClick={onBack} />
        <p className="clip-tools__title">Volumen</p>
      </div>
      {hasAudio ? (
        <>
          <div className="volume-tool__value">{Math.round(clip.volume * 100)}%</div>
          <input
            className="volume-tool__slider"
            type="range"
            aria-label="Volumen"
            min={0}
            max={MAX_VOLUME}
            step={0.05}
            value={clip.volume}
            onPointerDown={beginEdit}
            onChange={(e) => setClipVolumeLive(clipId, Number(e.target.value))}
          />
          <div className="volume-tool__actions">
            <button className="tool" onClick={() => set(clip.volume === 0 ? 1 : 0)}>
              {clip.volume === 0 ? <Volume2 size={20} /> : <VolumeX size={20} />}
              <span>{clip.volume === 0 ? 'Activar' : 'Silenciar'}</span>
            </button>
            <button className="tool" disabled={clip.volume === 1} onClick={() => set(1)}>
              <span className="volume-tool__reset">100%</span>
              <span>Original</span>
            </button>
            <button className="tool" onClick={() => void extractAudio(clipId)}>
              <AudioLines size={20} />
              <span>Extraer audio</span>
            </button>
          </div>
        </>
      ) : (
        <p className="muted volume-tool__empty">Este clip no tiene audio.</p>
      )}
    </div>
  );
}
