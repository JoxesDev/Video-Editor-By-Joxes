// SPDX-License-Identifier: GPL-3.0-or-later
// Ventana de efectos (panel lateral sin oscurecer el video) y biblioteca de efectos de escritorio.
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import type { EffectId } from '@/engine';
import { useProjectStore } from '@/features/project';
import { usePlaybackStore } from '@/features/preview';
import { EffectGrid } from './EffectGrid';

/** Reproduce el tramo de un efecto una vez (para verlo en vivo) y se detiene al terminar. */
export function previewEffect(id: string): void {
  const { player } = usePlaybackStore.getState();
  const o = useProjectStore.getState().overlays.find((x) => x.id === id);
  if (!player || !o) return;
  const end = o.start + o.duration;
  void player.seek(o.start + 0.01).then(async () => {
    await player.play();
    const off = player.onChange(({ currentTime, playing }) => {
      if (!playing) off();
      else if (currentTime >= end - 0.03) {
        off();
        player.pause();
        void player.seek(o.start + Math.min(o.duration / 2, 0.5));
      }
    });
  });
}

/** Agrega un efecto en el cursor y lo selecciona; devuelve su id. */
export function addEffectAtCursor(effect: EffectId): string {
  const { player, currentTime } = usePlaybackStore.getState();
  player?.pause();
  return useProjectStore.getState().addEffectOverlay(effect, currentTime);
}

interface EffectPickerProps {
  /** Efecto que se está cambiando. Sin él, el primer toque agrega un efecto nuevo en el cursor. */
  overlayId?: string;
  onClose: () => void;
}

/**
 * Ventana de efectos (celular y «Cambiar efecto» en escritorio). Al tocar un efecto se ve en
 * vivo sobre el video: el primer toque lo agrega en el cursor, los siguientes lo reemplazan.
 */
export function EffectPicker({ overlayId, onClose }: EffectPickerProps) {
  const target = useRef<string | null>(overlayId ?? null);
  const value = useProjectStore((s) => {
    const o = s.overlays.find((x) => x.id === target.current);
    return o?.kind === 'effect' ? o.effect : null;
  });

  // Escape cierra solo esta ventana (no la hoja de atrás).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  const pick = (effect: EffectId) => {
    const project = useProjectStore.getState();
    const current = project.overlays.find((o) => o.id === target.current);
    if (current?.kind === 'effect') {
      if (current.effect !== effect) project.updateOverlay(current.id, { effect });
      project.selectOverlay(current.id);
    } else {
      target.current = addEffectAtCursor(effect);
    }
    previewEffect(target.current!);
  };

  return createPortal(
    <div className="font-picker-backdrop" onClick={onClose}>
      <section className="font-picker" role="dialog" aria-label="Elegir efecto" onClick={(e) => e.stopPropagation()}>
        <header className="font-picker__header">
          <h2 className="font-picker__title">Efectos</h2>
          <button className="btn btn--primary font-picker__done" onClick={onClose}>
            <Check size={18} /> Listo
          </button>
        </header>
        <EffectGrid value={value} onPick={pick} />
        <p className="muted font-picker__note">
          {value
            ? 'Toca otro efecto para cambiarlo. Su duración se cambia desde los bordes en la línea de tiempo.'
            : 'Toca un efecto para agregarlo donde está el cursor (dura 3 s).'}
        </p>
      </section>
    </div>,
    document.body,
  );
}

/**
 * Escritorio: apartado de efectos en el panel izquierdo (como la biblioteca de CapCut). Clic
 * agrega el efecto en el cursor; también se puede arrastrar a la línea de tiempo.
 */
export function EffectLibrary() {
  const selected = useProjectStore((s) => {
    const o = s.overlays.find((x) => x.id === s.selectedOverlayId);
    return o?.kind === 'effect' ? o.effect : null;
  });
  return (
    <div className="effect-library">
      <p className="muted effect-library__hint">Clic para agregar en el cursor, o arrástralo a la línea de tiempo.</p>
      <EffectGrid
        desktop
        value={selected}
        onPick={(effect) => {
          const id = addEffectAtCursor(effect);
          const o = useProjectStore.getState().overlays.find((x) => x.id === id);
          if (o) void usePlaybackStore.getState().player?.seek(o.start + 0.01);
        }}
      />
    </div>
  );
}
