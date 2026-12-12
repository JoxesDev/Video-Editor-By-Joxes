// SPDX-License-Identifier: GPL-3.0-or-later
import { layoutClips, loadAudio, useProjectStore } from '@/features/project';
import { toast } from '@/shared/lib/toast';

/**
 * Separa el sonido del clip en la pista de audio (como en CapCut): se puede mover, recortar o
 * ponerle fundidos por separado. El clip queda en silencio para que no suene doble.
 */
export async function extractAudio(clipId: string) {
  const project = useProjectStore.getState();
  const clip = project.clips.find((c) => c.id === clipId);
  const media = project.media.find((m) => m.id === clip?.mediaId);
  if (!clip || !media) return;
  if ((clip.speed ?? 1) !== 1) {
    toast('Vuelve la velocidad a 1x para extraer el audio');
    return;
  }
  const start = layoutClips(project.clips).find((c) => c.id === clipId)?.start ?? 0;
  const id = project.addMedia(new File([media.file], `Audio de ${media.name}`, { type: media.file.type }), 'audio');
  try {
    const source = await loadAudio(id, media.file);
    project.updateMedia(id, { status: 'ready', audio: source.info });
    useProjectStore.getState().detachAudio(clipId, id, start);
    toast('Audio extraído a la pista de audio');
  } catch {
    project.updateMedia(id, { status: 'unsupported', error: 'No se pudo leer el audio.' });
    toast('No se pudo extraer el audio');
  }
}

