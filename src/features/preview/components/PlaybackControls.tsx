// SPDX-License-Identifier: GPL-3.0-or-later
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import { IconButton } from '@/shared/ui';
import { formatTimecode } from '@/shared/lib/time';
import { useProjectStore } from '@/features/project';
import { usePlaybackStore } from '../store';
import { AspectButton } from './ProjectSettings';

/** Controles de reproducción bajo la vista previa (escritorio). */
export function PlaybackControls({ onOpenProjectSettings }: { onOpenProjectSettings: () => void }) {
  const player = usePlaybackStore((s) => s.player);
  const playing = usePlaybackStore((s) => s.playing);
  const duration = usePlaybackStore((s) => s.duration);
  const isEmpty = useProjectStore((s) => s.clips.length === 0 && s.overlays.length === 0);

  return (
    <div className="transport">
      <CurrentTime />
      <div className="transport__buttons">
        <IconButton label="Ir al inicio (Inicio)" icon={<SkipBack size={18} />} disabled={isEmpty} onClick={() => void player?.seek(0)} />
        <IconButton
          className="transport__play"
          variant="round"
          label={playing ? 'Pausa (Espacio)' : 'Reproducir (Espacio)'}
          icon={playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
          disabled={!player || isEmpty}
          onClick={() => player?.toggle()}
        />
        <IconButton
          label="Ir al final (Fin)"
          icon={<SkipForward size={18} />}
          disabled={isEmpty}
          onClick={() => void player?.seek(duration)}
        />
      </div>
      <div className="transport__end">
        <span className="transport__time transport__time--total">{formatTimecode(duration)}</span>
        <AspectButton onClick={onOpenProjectSettings} />
      </div>
    </div>
  );
}

/** Solo el tiempo se vuelve a dibujar en cada cuadro, no los botones. */
function CurrentTime() {
  const currentTime = usePlaybackStore((s) => s.currentTime);
  return <span className="transport__time">{formatTimecode(currentTime)}</span>;
}
