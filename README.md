# Editor de video

Editor de video online de código abierto, estilo CapCut. Todo el procesamiento ocurre en el navegador: los videos nunca se suben a un servidor.

**Estado:** v0.7.0 — editar (dividir, recortar, mover, duplicar, deshacer), audio con volumen por clip y exportar a MP4. Interfaz estilo editor móvil en el celular y de escritorio en el computador. Ver el [CHANGELOG](CHANGELOG.md).

## Empezar

```bash
npm install
npm run dev
```

Abre la URL que muestra Vite en Chrome o Edge (WebCodecs funciona mejor en Chromium).

## Stack

- **Interfaz:** React + TypeScript + Zustand, íconos de [Lucide](https://lucide.dev)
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
2. [x] Línea de tiempo de una pista: cortar, recortar y mover
3. [x] Exportar a MP4 (con audio de los clips)
4. [ ] Varias pistas, texto y superposiciones
5. [ ] Transiciones, filtros y velocidad
6. [ ] Subtítulos automáticos, quitar fondo, plantillas

## Versiones

El proyecto usa [versionado semántico](https://semver.org/lang/es/) y registra los cambios en el [CHANGELOG](CHANGELOG.md).

Para publicar una versión:

1. Mueve las notas de "Sin publicar" del CHANGELOG a una sección con el número nuevo y haz commit.
2. Corre uno de estos comandos (sube el número en `package.json`, crea el commit y la etiqueta `vX.Y.Z`, y hace push):

```bash
npm run release:patch   # 0.2.0 → 0.2.1  correcciones
npm run release:minor   # 0.2.0 → 0.3.0  funcionalidades nuevas
npm run release:major   # 0.2.0 → 1.0.0  cambios incompatibles
```

Vercel despliega solo. Cada build publica `/version.json` (versión + commit) y la app lo revisa al abrirse, cada 5 minutos y al volver al frente. Si hay un build más nuevo, muestra un aviso para actualizar.

## Licencia

[GPL-3.0-or-later](LICENSE)
