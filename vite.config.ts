import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

// Los headers COOP/COEP activan SharedArrayBuffer (necesario para FFmpeg.wasm multihilo).
const crossOriginIsolation = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

// --- Información de la versión ---------------------------------------------------------------
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};

function gitCommit(): string {
  // En Vercel viene en una variable de entorno; en local se lee de git.
  if (process.env.VERCEL_GIT_COMMIT_SHA) return process.env.VERCEL_GIT_COMMIT_SHA;
  try {
    return execSync('git rev-parse HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'dev';
  }
}

// --- Canal (beta o alpha) ---------------------------------------------------------------------
// Cada canal vive en su carpeta: joxes-editor.vercel.app/beta (rama main) y /alpha (rama alpha).
const channel: 'alpha' | 'beta' =
  (process.env.APP_CHANNEL as 'alpha' | 'beta' | undefined) ??
  (process.env.VERCEL_GIT_COMMIT_REF === 'alpha' ? 'alpha' : 'beta');

/**
 * Novedades de la versión actual: la sección de CHANGELOG.md de esta versión (sin el título),
 * para mostrarla en Ajustes.
 */
function currentChanges(version: string): string {
  try {
    const md = readFileSync(new URL('./CHANGELOG.md', import.meta.url), 'utf8');
    const start = md.indexOf(`## [${version}]`);
    if (start < 0) return '';
    const body = md.slice(md.indexOf('\n', start) + 1);
    const next = body.search(/^## \[/m);
    return (next < 0 ? body : body.slice(0, next)).trim();
  } catch {
    return '';
  }
}

const buildInfo = {
  version: pkg.version,
  channel,
  commit: gitCommit().slice(0, 7),
  builtAt: new Date().toISOString(),
};

/**
 * Publica version.json junto al build (la app lo consulta para saber si hay una versión nueva)
 * y el manifiesto de la app, con el nombre del canal para poder instalar las dos.
 */
function versionFile(): Plugin {
  return {
    name: 'version-file',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify(buildInfo, null, 2),
      });
      const name = channel === 'alpha' ? 'Joxes Editor Alpha' : 'Joxes Editor';
      this.emitFile({
        type: 'asset',
        fileName: 'manifest.webmanifest',
        source: JSON.stringify(
          {
            name,
            short_name: channel === 'alpha' ? 'Editor α' : 'Joxes Editor',
            description: 'Editor de video online de código abierto, estilo CapCut',
            lang: 'es',
            id: `/${channel}/`,
            start_url: './',
            scope: './',
            display: 'fullscreen',
            display_override: ['fullscreen', 'standalone'],
            orientation: 'landscape',
            background_color: '#111214',
            theme_color: '#111214',
            icons: [
              { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
              { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
              { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            ],
          },
          null,
          2,
        ),
      });
    },
    transformIndexHtml(html) {
      return html.replaceAll('%APP_TITLE%', channel === 'alpha' ? 'Editor α' : 'Joxes Editor');
    },
  };
}

/**
 * Las licencias OFL y Apache piden distribuir el aviso de licencia junto a las fuentes: se
 * publica la de cada fuente de Fontsource en fonts/licenses/<fuente>.txt.
 */
function fontLicenses(): Plugin {
  return {
    name: 'font-licenses',
    generateBundle() {
      const dir = fileURLToPath(new URL('./node_modules/@fontsource/', import.meta.url));
      if (!existsSync(dir)) return;
      for (const pkg of readdirSync(dir)) {
        const file = `${dir}${pkg}/LICENSE`;
        if (!existsSync(file)) continue;
        this.emitFile({ type: 'asset', fileName: `fonts/licenses/${pkg}.txt`, source: readFileSync(file, 'utf8') });
      }
    },
  };
}

export default defineConfig(({ command, isPreview }) => ({
  // En el build, cada canal va en su carpeta (/beta/ o /alpha/); en desarrollo, en la raíz.
  base: command === 'build' || isPreview ? `/${channel}/` : '/',
  build: { outDir: `dist/${channel}`, emptyOutDir: true },
  plugins: [react(), versionFile(), fontLicenses()],
  define: {
    __APP_CHANNEL__: JSON.stringify(channel),
    __APP_VERSION__: JSON.stringify(buildInfo.version),
    __APP_COMMIT__: JSON.stringify(buildInfo.commit),
    __APP_BUILT_AT__: JSON.stringify(buildInfo.builtAt),
    __APP_CHANGES__: JSON.stringify(currentChanges(buildInfo.version)),
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: { headers: crossOriginIsolation },
  preview: { headers: crossOriginIsolation },
}));
