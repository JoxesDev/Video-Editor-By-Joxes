// SPDX-License-Identifier: GPL-3.0-or-later

export interface BuildInfo {
  version: string; // semver, desde package.json
  commit: string; // commit corto de git
  builtAt: string; // fecha ISO del build
}

/** Versión que está corriendo ahora en el navegador. */
export const currentBuild: BuildInfo = {
  version: __APP_VERSION__,
  commit: __APP_COMMIT__,
  builtAt: __APP_BUILT_AT__,
};

/** Dos builds son distintos si cambió el commit, aunque no se haya subido el número de versión. */
export function isDifferentBuild(a: BuildInfo, b: BuildInfo): boolean {
  return a.commit !== b.commit || a.version !== b.version;
}

/** "v0.2.0 (4cc7193)" */
export function formatBuild(info: BuildInfo): string {
  return `v${info.version} (${info.commit})`;
}

export type ReleaseChannel = 'alpha' | 'beta' | 'rc' | 'stable';

/**
 * Etapa de la versión según su sufijo semver: "0.7.3-alpha.1" → alpha, "1.0.0" → stable.
 * Antes de la 1.0 todo es preliminar; el sufijo lo hace explícito en la app.
 */
export function releaseChannel(version: string): ReleaseChannel {
  const pre = version.split('-')[1]?.split('.')[0];
  return pre === 'alpha' || pre === 'beta' || pre === 'rc' ? pre : 'stable';
}
