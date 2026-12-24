# Editor de video

Editor de video online de código abierto, estilo CapCut. Todo el procesamiento ocurre en el navegador: los videos nunca se suben a un servidor.

**Estado:** alpha (v1.3.0-alpha.4) — video principal con videos, imágenes y fondos, separado de las capas, 7 relaciones de aspecto (16:9, 9:16, 1:1, 4:5, 3:4, 4:3 y 21:9) con el video ajustado o llenando la pantalla, proyectos guardados en el dispositivo (Mis proyectos, guardado automático, puntos guardados y archivo `.proyect`), 45 fondos ya hechos (colores, degradados y diseños), editar (dividir, recortar, mover, duplicar, deshacer), texto avanzado (79 fuentes de Google Fonts, borde, sombra, brillo, fondo, modos de fusión y 56 animaciones, también por letra y por palabra), imágenes y video sobre video (las capas se dividen, cambian de velocidad y pasan al video principal o al revés), chroma key para quitar cualquier color de una capa, 29 efectos de video estilo CapCut, filtros de color, velocidad, 57 transiciones estilo CapCut (cámara, 3D, formas y efectos), subtítulos automáticos, pista de audio con volumen, fundidos, velocidad, tono, ecualizador y 16 efectos de voz, y exportar a MP4. Interfaz estilo editor móvil en el celular y de escritorio en el computador. Ver el [CHANGELOG](CHANGELOG.md).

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
4. [x] Texto, capas de imagen y video sobre video en filas sobre el video
5. [x] Transiciones, filtros y velocidad
6. [ ] Subtítulos automáticos, quitar fondo, plantillas

## Versiones

El proyecto usa [versionado semántico](https://semver.org/lang/es/) y registra los cambios en el [CHANGELOG](CHANGELOG.md).

### Etapas

| Etapa | Versiones | Qué significa |
|---|---|---|
| **Alpha** | `X.Y.Z-alpha.N` | Las novedades apenas se hacen; puede tener errores y cambiar mucho. |
| **Beta** | `X.Y.Z-beta.N` | Funciones completas para un uso normal; se pulen detalles y errores. |
| **Estable** | `1.0.0` en adelante | Lista para usar; los cambios que rompen algo suben el número mayor. |

La app muestra una insignia **Alpha** o **Beta** junto a la versión mientras no sea estable.

### Canales

Cada canal vive en su propia dirección y solo avisa las actualizaciones de su canal (quien usa la beta nunca recibe una alpha). Se cambia desde **Ajustes → Canal**.

| Canal | Dirección | Rama de git |
|---|---|---|
| Beta | https://joxes-editor.vercel.app/beta/ | `main` |
| Alpha | https://joxes-editor.vercel.app/alpha/ | `alpha` |

El trabajo nuevo va primero a `alpha`. Cuando está probado, se une a `main` y se publica como beta:

```bash
git checkout main && git merge alpha   # deja en package.json la versión beta (X.Y.Z-beta.N)
```

Las dos versiones comparten la dirección `joxes-editor.vercel.app` (la carpeta `router/` es un proyecto de Vercel aparte que reparte `/beta` y `/alpha`). Cada build se compila para su carpeta; el canal sale de la rama (`VERCEL_GIT_COMMIT_REF`) o de la variable `APP_CHANNEL`.

### Publicar una versión

1. Mueve las notas de "Sin publicar" del CHANGELOG a una sección con el número nuevo y haz commit.
2. Corre uno de estos comandos (sube el número en `package.json`, crea el commit y la etiqueta `vX.Y.Z`, y hace push):

```bash
npm run release:alpha         # 0.7.3-alpha.1 → 0.7.3-alpha.2   correcciones o cambios chicos
npm run release:minor-alpha   # 0.7.3-alpha.2 → 0.8.0-alpha.0   funcionalidades nuevas
```

Más adelante, para beta y estable: `npm version prerelease --preid beta`, `release:patch`, `release:minor`, `release:major`.

Vercel despliega solo. Cada build publica `/version.json` (versión + commit) y la app lo revisa al abrirse, cada 5 minutos y al volver al frente. Si hay un build más nuevo, muestra un aviso para actualizar.

## Licencia

[GPL-3.0-or-later](LICENSE)

Las fuentes de los textos son de Google Fonts, distribuidas con [Fontsource](https://fontsource.org) bajo la SIL Open Font License 1.1 o la Apache License 2.0 (según cada fuente). La licencia de cada una se publica con la app en `fonts/licenses/`.
