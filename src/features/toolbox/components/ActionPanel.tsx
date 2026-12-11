// SPDX-License-Identifier: GPL-3.0-or-later
import {
  AudioLines,
  Copy,
  Film,
  Layers,
  Library,
  Mic,
  Pause,
  Play,
  Plus,
  Scissors,
  Share,
  Trash2,
  Type,
} from 'lucide-react';
import { IconButton, RadialMenu } from '@/shared/ui';
import { useFilePicker } from '@/shared/hooks/useFilePicker';
import { toast } from '@/shared/lib/toast';
import { findSplitTarget, layoutClips, useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';
import { useImportMedia } from '@/features/media-library';

interface ActionPanelProps {
  onOpenLibrary: () => void;
  onOpenExport: () => void;
}

/**
 * Panel derecho. Sin selección: menú circular para agregar cosas al proyecto.
 * Con un clip seleccionado: herramientas de ese clip.
 */
export function ActionPanel({ onOpenLibrary, onOpenExport }: ActionPanelProps) {
  const selectedId = useProjectStore((s) => s.selectedClipId);
  const player = usePlaybackStore((s) => s.player);
  const playing = usePlaybackStore((s) => s.playing);
  const isEmpty = useProjectStore((s) => s.clips.length === 0);
  const openPicker = useFilePicker(useImportMedia());

  const soon = (what: string) => () => toast(`${what}: próximamente`);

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
        {selectedId ? (
          <ClipTools clipId={selectedId} />
        ) : (
          <RadialMenu
            top={{ label: 'Medios', icon: <Film size={30} />, onClick: onOpenLibrary }}
            left={{ label: 'Capa', icon: <Layers size={30} />, soon: true, onClick: soon('Capas') }}
            right={{ label: 'Audio', icon: <AudioLines size={30} />, soon: true, onClick: soon('Audio') }}
            bottom={{ label: 'Grabar', icon: <Mic size={30} />, soon: true, onClick: soon('Grabar voz') }}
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

/** Herramientas del clip seleccionado. */
function ClipTools({ clipId }: { clipId: string }) {
  const clips = useProjectStore((s) => s.clips);
  const { splitAt, deleteClip, duplicateClip } = useProjectStore.getState();
  const currentTime = usePlaybackStore((s) => s.currentTime);
  const canSplit = !!findSplitTarget(layoutClips(clips), clipId, currentTime);

  return (
    <div className="clip-tools">
      <p className="clip-tools__title">Clip</p>
      <div className="clip-tools__grid">
        <button className="tool" disabled={!canSplit} onClick={() => splitAt(currentTime)}>
          <Scissors size={26} />
          <span>Dividir</span>
        </button>
        <button className="tool" onClick={() => duplicateClip(clipId)}>
          <Copy size={26} />
          <span>Duplicar</span>
        </button>
        <button className="tool tool--danger" onClick={() => deleteClip(clipId)}>
          <Trash2 size={26} />
          <span>Eliminar</span>
        </button>
        <button className="tool" onClick={() => toast('Texto: próximamente')}>
          <Type size={26} />
          <span>Texto</span>
        </button>
      </div>
      <p className="clip-tools__hint">Arrastra los bordes celestes para recortar</p>
    </div>
  );
}
