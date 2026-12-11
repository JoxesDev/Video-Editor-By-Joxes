// SPDX-License-Identifier: GPL-3.0-or-later
import { currentBuild, releaseChannel } from '../../lib/version';

const LABELS = { alpha: 'Alpha', beta: 'Beta', rc: 'RC' } as const;

/** Insignia "Alpha"/"Beta" de la versión actual. No muestra nada en versiones estables. */
export function ChannelBadge({ className = '' }: { className?: string }) {
  const channel = releaseChannel(currentBuild.version);
  if (channel === 'stable') return null;
  return (
    <span
      className={`channel-badge channel-badge--${channel} ${className}`}
      title={`Versión ${LABELS[channel].toLowerCase()}: en desarrollo, puede tener errores`}
    >
      {LABELS[channel]}
    </span>
  );
}
