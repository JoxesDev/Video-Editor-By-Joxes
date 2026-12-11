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
