// SPDX-License-Identifier: GPL-3.0-or-later
import { FlaskConical, ShieldCheck } from 'lucide-react';
import { currentBuild, releaseChannel } from '@/shared/lib/version';

/**
 * Canales de versiones. Cada uno vive en su propia dirección y solo avisa de las
 * actualizaciones de su canal: quien usa la beta nunca recibe una alpha.
 */
export const CHANNELS = {
  beta: {
    url: 'https://video-editor-by-joxes.vercel.app',
    label: 'Beta',
    text: 'Más estable. Recibe las novedades cuando ya se probaron en la alpha.',
  },
  alpha: {
    url: 'https://video-editor-by-joxes-alpha.vercel.app',
    label: 'Alpha',
    text: 'Las novedades primero, apenas se hacen. Puede tener errores.',
  },
} as const;

export type Channel = keyof typeof CHANNELS;

/** Canal en uso: por la dirección (en desarrollo local, por el número de versión). */
export function currentChannel(): Channel {
  const host = location.hostname;
  if (host === new URL(CHANNELS.alpha.url).hostname) return 'alpha';
  if (host === new URL(CHANNELS.beta.url).hostname) return 'beta';
  return releaseChannel(currentBuild.version) === 'alpha' ? 'alpha' : 'beta';
}

export function ChannelPicker() {
  const current = currentChannel();
  const choose = (c: Channel) => {
    if (c === current) return;
    const ok = window.confirm(
      `¿Cambiar a la versión ${CHANNELS[c].label}?\n\nSe abre en otra dirección: si instalaste la app, instala también esa. ` +
        'Los proyectos guardados en este navegador no se comparten entre versiones.',
    );
    if (ok) location.href = CHANNELS[c].url;
  };

  return (
    <div className="channels">
      {(Object.keys(CHANNELS) as Channel[]).map((c) => (
        <button
          key={c}
          className={`channel-option${c === current ? ' is-active' : ''}`}
          onClick={() => choose(c)}
          aria-pressed={c === current}
        >
          <span className="channel-option__icon">
            {c === 'beta' ? <ShieldCheck size={20} /> : <FlaskConical size={20} />}
          </span>
          <span className="channel-option__text">
            <b>
              {CHANNELS[c].label}
              {c === current && ' · en uso'}
            </b>
            <span>{CHANNELS[c].text}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
