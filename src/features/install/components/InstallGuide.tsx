// SPDX-License-Identifier: GPL-3.0-or-later
import { Download, EllipsisVertical, Ellipsis, Share, SquarePlus, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/shared/ui';
import { isInstalled, isIosSafari, platform, useInstallStore } from '../store';

/** Guía para instalar el editor como app (ícono en la pantalla de inicio). */
export function InstallGuide() {
  const { open, promptEvent, dismiss, installNow } = useInstallStore();
  if (!open) return null;
  const installed = isInstalled();

  return (
    <div className="install" role="dialog" aria-modal="true" aria-labelledby="install-title">
      <div className="install__card">
        <button className="install__close" aria-label="Cerrar" onClick={dismiss}>
          <X size={20} />
        </button>
        <img className="install__icon" src={`${import.meta.env.BASE_URL}icons/apple-touch-icon.png`} alt="" />
        <h2 id="install-title" className="install__title">
          {installed ? 'Ya tienes la app instalada' : 'Instala el editor en tu celular'}
        </h2>
        {!installed && (
          <p className="install__text">
            Se abre en pantalla completa desde su ícono, sin la barra del navegador, y queda más espacio para editar.
          </p>
        )}

        {!installed && platform === 'ios' && (
          <ol className="install__steps">
            {!isIosSafari && (
              <Step icon={<Share size={18} />}>
                Si no te aparece la opción, abre esta página en <b>Safari</b>.
              </Step>
            )}
            <Step icon={<Share size={18} />}>
              Toca <b>Compartir</b> (el cuadrado con una flecha). En iOS 26 está dentro del menú{' '}
              <Ellipsis size={14} className="install__inline" />.
            </Step>
            <Step icon={<SquarePlus size={18} />}>
              Elige <b>Agregar a inicio</b> (o "Agregar a pantalla de inicio"). Si no la ves, desliza la lista hacia
              abajo.
            </Step>
            <Step icon={<Download size={18} />}>
              Toca <b>Agregar</b> y abre el editor desde el ícono nuevo.
            </Step>
          </ol>
        )}

        {!installed && platform === 'android' && (
          <>
            {promptEvent ? (
              <Button variant="primary" className="install__cta" onClick={() => void installNow()}>
                <Download size={18} /> Instalar app
              </Button>
            ) : (
              <ol className="install__steps">
                <Step icon={<EllipsisVertical size={18} />}>
                  Toca el menú <b>⋮</b> de Chrome (arriba a la derecha).
                </Step>
                <Step icon={<SquarePlus size={18} />}>
                  Elige <b>Instalar app</b> o <b>Agregar a la pantalla principal</b>.
                </Step>
                <Step icon={<Download size={18} />}>
                  Confirma con <b>Instalar</b> y abre el editor desde el ícono nuevo.
                </Step>
              </ol>
            )}
          </>
        )}

        {!installed && platform === 'other' && (
          <p className="install__text">
            Ábrelo en el navegador de tu celular para instalarlo. En computador, Chrome y Edge muestran un ícono de
            instalar en la barra de direcciones.
          </p>
        )}

        <button className="install__later" onClick={dismiss}>
          {installed ? 'Cerrar' : 'Ahora no, seguir en el navegador'}
        </button>
      </div>
    </div>
  );
}

function Step({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="install__step">
      <span className="install__step-icon">{icon}</span>
      <span>{children}</span>
    </li>
  );
}
