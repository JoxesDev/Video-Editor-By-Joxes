/// <reference types="vite/client" />

// Valores inyectados en el build por vite.config.ts
declare const __APP_VERSION__: string;
declare const __APP_COMMIT__: string;
declare const __APP_CHANNEL__: 'alpha' | 'beta';
declare const __APP_BUILT_AT__: string;
/** Novedades de esta versión (sección del CHANGELOG, en Markdown sencillo). */
declare const __APP_CHANGES__: string;
