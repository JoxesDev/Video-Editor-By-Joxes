// SPDX-License-Identifier: GPL-3.0-or-later
import { useState } from 'react';
import { Pipette } from 'lucide-react';
import { DEFAULT_CHROMA, detectKeyColor, type ChromaKey } from '@/engine';
import { nowTime } from '@/features/preview';
import { useProjectStore, type ImageOverlay, type VideoOverlay } from '@/features/project';
import { layerFrame, pixelsOf } from '../lib/layerFrame';
import { ColorDropper } from './ColorDropper';
import { ColorPicker, Dot, Slider, Toggle } from './controls';

/** Verde y azul de estudio, verde puro, blanco y negro. */
const KEY_COLORS = ['#00b140', '#00ff00', '#0047bb', '#ffffff', '#000000'];

/** Color del fondo de la capa, para empezar con el recorte ya hecho en la mayoría de los casos. */
async function backgroundColor(o: ImageOverlay | VideoOverlay): Promise<string | null> {
  try {
    const frame = await layerFrame(o, nowTime());
    if (!frame) return null;
    const color = detectKeyColor(pixelsOf(frame));
    frame.width = frame.height = 0;
    return color;
  } catch (err) {
    console.warn('No se pudo detectar el color del fondo', err);
    return null;
  }
}

/** Chroma key: quitar un color de una capa de imagen o video. */
export function ChromaSection({ overlay }: { overlay: ImageOverlay | VideoOverlay }) {
  const { updateOverlay, updateOverlayLive } = useProjectStore.getState();
  const [picking, setPicking] = useState(false);
  const value: ChromaKey = overlay.chroma ?? DEFAULT_CHROMA;
  const enabled = !!overlay.chroma?.enabled;
  // Tocar cualquier ajuste lo enciende, para que se vea el cambio enseguida.
  const set = (patch: Partial<ChromaKey>) => updateOverlay(overlay.id, { chroma: { ...value, enabled: true, ...patch } });
  const live = (patch: Partial<ChromaKey>) => updateOverlayLive(overlay.id, { chroma: { ...value, enabled: true, ...patch } });

  const toggle = async (on: boolean) => {
    if (!on || overlay.chroma) return set({ enabled: on });
    // La primera vez, se busca el color del fondo.
    const color = await backgroundColor(overlay);
    set(color ? { color } : {});
  };

  return (
    <>
      <Toggle label="Quitar un color" checked={enabled} onChange={(on) => void toggle(on)} />
      <button className="chip chroma-pick" onClick={() => setPicking(true)}>
        <Pipette size={18} />
        <span>Elegir color {overlay.kind === 'video' ? 'del video' : 'de la imagen'}</span>
        <Dot color={value.color} />
      </button>
      <ColorPicker colors={KEY_COLORS} value={value.color} onPick={(color) => set({ color })} onLive={(color) => live({ color })} />
      <Slider label="Tolerancia" min={0.02} max={1} step={0.01} value={value.tolerance} onChange={(tolerance) => live({ tolerance })} />
      <Slider label="Suavizar" min={0} max={1} step={0.01} value={value.softness} onChange={(softness) => live({ softness })} />
      <Slider label="Reflejo" min={0} max={1} step={0.01} value={value.spill} onChange={(spill) => live({ spill })} />
      <p className="muted overlay-form__hint">
        Sube «Tolerancia» si queda parte del fondo y bájala si se borra algo que no debe. «Reflejo» quita el tinte del
        fondo que queda en los bordes.
      </p>
      {picking && (
        <ColorDropper
          overlay={overlay}
          onPick={(color) => {
            set({ color });
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </>
  );
}
