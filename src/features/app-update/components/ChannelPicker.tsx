// SPDX-License-Identifier: GPL-3.0-or-later
import { FlaskConical, ShieldCheck } from 'lucide-react';

/**
 * Canales de versiones. Cada uno vive en su propia dirección y solo avisa de las
 * actualizaciones de su canal: quien usa la beta nunca recibe una alpha.
 */
export const CHANNELS = {
  beta: {
    url: 'https://joxes-editor.vercel.app/beta/',
    label: 'Beta',
    text: 'Más estable. Recibe las novedades cuando ya se probaron en la alpha.',
  },
  alpha: {
    url: 'https://joxes-editor.vercel.app/alpha/',
    label: 'Alpha',
    text: 'Las novedades primero, apenas se hacen. Puede tener errores.',
  },
} as const;

export type Channel = keyof typeof CHANNELS;

/** Canal de este build (la rama alpha compila el canal alpha; main, la beta). */
export const currentChannel = (): Channel => __APP_CHANNEL__;

export function ChannelPicker() {
  const current = currentChannel();
  const choose = (c: Channel) => {
    if (c === current) return;
    const ok = window.confirm(
      `¿Cambiar a la versión ${CHANNELS[c].label}?\n\nSe abre en ${CHANNELS[c].url.replace('https://', '')}. ` +
        'Si instalaste la app, instala también esa: son dos apps separadas.',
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
