# Editor de video

Editor de video online de código abierto, estilo CapCut. Todo el procesamiento ocurre en el navegador: los videos nunca se suben a un servidor.

**Estado:** paso 1 — importar un video y reproducirlo en el canvas.

## Empezar

```bash
npm install
npm run dev
```

Abre la URL que muestra Vite en Chrome o Edge (WebCodecs funciona mejor en Chromium).

## Stack

- **Interfaz:** React + TypeScript + Zustand
- **Video:** WebCodecs + [Mediabunny](https://mediabunny.dev) (camino rápido); FFmpeg.wasm como respaldo para formatos raros (pendiente)
- **Render:** Canvas 2D por ahora; WebGL (PixiJS) más adelante
- **Hosting:** Vercel (ver `vercel.json` para los headers COOP/COEP)

## Arquitectura

Arquitectura por funcionalidad + atomic design:

```
src/
├─ app/           # página: ensambla features sobre el template
├─ shared/ui/     # atomic design: atoms, molecules, organisms, templates (sin lógica de negocio)
├─ features/      # una carpeta por funcionalidad, cada una expone su API en index.ts
├─ engine/        # núcleo en TypeScript puro, sin React (reutilizable en Tauri)
└─ storage/       # persistencia con OPFS (pendiente)
```

**Reglas de importación:**

- `shared/ui` no importa features.
- Las features importan otras features solo desde su `index.ts`.
- `engine/` no importa React ni Zustand.

## Hoja de ruta

1. [x] Importar un video y reproducirlo en el canvas
2. [ ] Línea de tiempo de una pista: cortar, recortar y mover
3. [ ] Exportar a MP4
4. [ ] Varias pistas, texto y superposiciones
5. [ ] Transiciones, filtros y velocidad
6. [ ] Subtítulos automáticos, quitar fondo, plantillas

## Licencia

[GPL-3.0-or-later](LICENSE)
