// SPDX-License-Identifier: GPL-3.0-or-later
import {
  AudioLines,
  Captions,
  ChevronLeft,
  Copy,
  Film,
  Clapperboard,
  Image as ImageIcon,
  Layers,
  Library,
  PaintBucket,
  Pause,
  Pencil,
  Play,
  Plus,
  Scissors,
  Share,
  Sparkles,
  Trash2,
  Type,
  Volume2,
} from 'lucide-react';
import { IconButton, RadialMenu } from '@/shared/ui';
import { useFilePicker } from '@/shared/hooks/useFilePicker';
import { toast } from '@/shared/lib/toast';
import { overlayKindLabel, overlayLabel, useProjectStore } from '@/features/project';
import { usePlaybackStore, useCanSplitClip, useCanSplitAudio, useCanSplitOverlay, nowTime } from '@/features/preview';
import { canGoToMain, clipToLayer, layerToMain, useImportMedia } from '@/features/media-library';
import { ClipFunctionList, EffectPicker, type ClipSectionId } from '@/features/effects';
import { useToolView } from '../store';
import { AUDIO_ACCEPT } from '@/shared/lib/media';
import { AudioControls } from '@/features/audio-track';
import { FontPicker, OverlayFunctionList, type OverlaySectionId } from '@/features/overlays';
import { useEffect, useState } from 'react';

interface ActionPanelProps {
  onOpenLibrary: () => void;
  /** Abrir los fondos ya hechos para agregar uno como capa. */
  onOpenLayerBackgrounds: () => void;
  onOpenExport: () => void;
  onOpenSubtitles: () => void;
  /** Abrir la edición de una capa: el contenido del texto ('text', por defecto) o una función. */
  onEditOverlay: (id: string, section?: OverlaySectionId | 'text') => void;
  /** Abrir el ajuste de una función de un clip del video principal. */
  onEditClip: (id: string, section: ClipSectionId) => void;
}

/**
 * Panel derecho. Sin selección: menú circular para agregar cosas al proyecto.
 * Con un clip o una capa seleccionados: sus herramientas.
 */
export function ActionPanel({ onOpenLibrary, onOpenLayerBackgrounds, onOpenExport, onOpenSubtitles, onEditOverlay, onEditClip }: ActionPanelProps) {
  const selectedId = useProjectStore((s) => s.selectedClipId);
  const selectedOverlayId = useProjectStore((s) => s.selectedOverlayId);
  const selectedAudioId = useProjectStore((s) => s.selectedAudioId);
  const player = usePlaybackStore((s) => s.player);
  const playing = usePlaybackStore((s) => s.playing);
  const isEmpty = useProjectStore((s) => s.clips.length === 0 && s.overlays.length === 0 && s.audioClips.length === 0);
  const importMedia = useImportMedia();
  // Videos y fotos al video principal.
  const openPicker = useFilePicker(importMedia, 'video/*,image/*');
  // Capa: imagen, sticker o video (video sobre video).
  const openLayerPicker = useFilePicker((files) => void importMedia(files, { asOverlay: true }), 'image/*,video/*');
  // Solo audio: si se aceptan videos, iOS muestra fotos/cámara en vez de los archivos de música.
  // (El sonido de un video se saca con "Extraer audio" en el clip.)
  const openAudioPicker = useFilePicker((files) => void importMedia(files, { asAudio: true }), AUDIO_ACCEPT);

  const addText = () => {
    const id = useProjectStore.getState().addTextOverlay(usePlaybackStore.getState().currentTime);
    onEditOverlay(id);
  };
  // «Capa» abre un submenú: imagen/video, fondo o efecto. La ventana de efectos queda abierta aunque
  // cambie la selección (al agregar, el efecto nuevo queda seleccionado).
  const [layerMenu, setLayerMenu] = useState(false);
  const [effects, setEffects] = useState<{ overlayId?: string } | null>(null);
  const anySelected = !!(selectedOverlayId || selectedAudioId || selectedId);
  useEffect(() => {
    if (anySelected) setLayerMenu(false);
  }, [anySelected]);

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
          <OverlayTools
            overlayId={selectedOverlayId}
            onEdit={(section) => onEditOverlay(selectedOverlayId, section)}
            onChangeEffect={() => setEffects({ overlayId: selectedOverlayId })}
          />
        ) : selectedAudioId ? (
          <AudioTools audioId={selectedAudioId} />
        ) : selectedId ? (
          <ClipTools clipId={selectedId} onEdit={(section) => onEditClip(selectedId, section)} />
        ) : layerMenu ? (
          <SubTool title="Capa" onBack={() => setLayerMenu(false)}>
            <div className="layer-menu">
              <button
                className="tool layer-menu__item"
                onClick={() => {
                  setLayerMenu(false);
                  openLayerPicker();
                }}
              >
                <ImageIcon size={30} />
                <span>Imagen o video</span>
              </button>
              <button
                className="tool layer-menu__item layer-menu__item--background"
                onClick={() => {
                  setLayerMenu(false);
                  onOpenLayerBackgrounds();
                }}
              >
                <PaintBucket size={30} />
                <span>Fondos</span>
              </button>
              <button className="tool layer-menu__item layer-menu__item--effect" onClick={() => setEffects({})}>
                <Sparkles size={30} />
                <span>Efectos</span>
              </button>
            </div>
          </SubTool>
        ) : (
          <RadialMenu
            top={{ label: 'Medios', icon: <Film size={30} />, onClick: onOpenLibrary }}
            left={{ label: 'Capa', icon: <Layers size={30} />, onClick: () => setLayerMenu(true) }}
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
      {effects && (
        <EffectPicker
          overlayId={effects.overlayId}
          onClose={() => {
            setEffects(null);
            setLayerMenu(false);
          }}
        />
      )}
    </div>
  );
}

/**
 * Herramientas de la capa seleccionada (texto, imagen o video), como en KineMaster: arriba las acciones
 * y debajo la lista de funciones; cada una abre su ajuste en la hoja lateral. «Editar» solo
 * cambia lo que dice el texto. La fuente se elige en su propia ventana.
 */
function OverlayTools({
  overlayId,
  onEdit,
  onChangeEffect,
}: {
  overlayId: string;
  onEdit: (section: OverlaySectionId | 'text') => void;
  onChangeEffect: () => void;
}) {
  const overlay = useProjectStore((s) => s.overlays.find((o) => o.id === overlayId));
  const canSplit = useCanSplitOverlay(overlayId);
  const { duplicateOverlay, deleteOverlay, splitOverlayAt, updateOverlay } = useProjectStore.getState();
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
        <button className="tool tool--row" disabled={!canSplit} onClick={() => splitOverlayAt(overlayId, nowTime())} aria-label="Dividir">
          <Scissors size={18} />
          <span>Dividir</span>
        </button>
        <button className="tool tool--row" onClick={() => duplicateOverlay(overlayId)} aria-label="Duplicar">
          <Copy size={18} />
          <span>Duplicar</span>
        </button>
        <button className="tool tool--row tool--danger" onClick={() => deleteOverlay(overlayId)} aria-label="Eliminar">
          <Trash2 size={18} />
          <span>Eliminar</span>
        </button>
      </div>
      {canGoToMain(overlay) && (
        <button className="tool tool--row overlay-tools__switch" onClick={() => layerToMain(overlayId)}>
          <Clapperboard size={18} />
          <span>Pasar al video principal</span>
        </button>
      )}
      <div className="overlay-tools__list">
        <OverlayFunctionList
          overlay={overlay}
          compact
          onOpen={(id) => (id === 'font' ? setFontsOpen(true) : id === 'effect' ? onChangeEffect() : onEdit(id))}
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

/**
 * Herramientas del clip seleccionado, igual que los textos: arriba las acciones y debajo la
 * lista de funciones; cada una abre su ajuste en la hoja lateral.
 */
function ClipTools({ clipId, onEdit }: { clipId: string; onEdit: (section: ClipSectionId) => void }) {
  const toolView = useToolView();
  const { splitAt, deleteClip, duplicateClip } = useProjectStore.getState();
  const canSplit = useCanSplitClip(clipId);

  // La línea de tiempo pide abrir una función (por ejemplo, la transición de una unión).
  const pending = toolView.clipId === clipId && toolView.view !== 'main' ? toolView.view : null;
  useEffect(() => {
    if (!pending) return;
    onEdit(pending);
    useToolView.getState().open('main', clipId);
  }, [pending, clipId, onEdit]);

  return (
    <div className="clip-tools overlay-tools">
      <p className="clip-tools__title">Clip</p>
      <div className="overlay-tools__actions">
        <button className="tool tool--row" disabled={!canSplit} onClick={() => splitAt(nowTime())} aria-label="Dividir">
          <Scissors size={18} />
          <span>Dividir</span>
        </button>
        <button className="tool tool--row" onClick={() => duplicateClip(clipId)} aria-label="Duplicar">
          <Copy size={18} />
          <span>Duplicar</span>
        </button>
        <button className="tool tool--row tool--danger" onClick={() => deleteClip(clipId)} aria-label="Eliminar">
          <Trash2 size={18} />
          <span>Eliminar</span>
        </button>
      </div>
      <button className="tool tool--row overlay-tools__switch" onClick={() => clipToLayer(clipId)}>
        <Layers size={18} />
        <span>Pasar a capa</span>
      </button>
      <div className="overlay-tools__list">
        <ClipFunctionList clipId={clipId} compact onOpen={onEdit} />
      </div>
    </div>
  );
}

/** Herramientas de un clip de la pista de audio. */
function AudioTools({ audioId }: { audioId: string }) {
  const toolView = useToolView();
  const view = toolView.clipId === audioId ? toolView.view : 'main';
  const a = useProjectStore((s) => s.audioClips.find((x) => x.id === audioId));
  const canSplit = useCanSplitAudio(audioId);
  const { splitAudioAt, duplicateAudio, deleteAudio } = useProjectStore.getState();
  if (!a) return null;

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
        <button className="tool" disabled={!canSplit} onClick={() => splitAudioAt(audioId, nowTime())}>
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

