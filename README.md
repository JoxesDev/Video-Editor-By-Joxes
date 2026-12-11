# Editor de video

Editor de video online de código abierto, estilo CapCut. Todo el procesamiento ocurre en el navegador: los videos nunca se suben a un servidor.

**Estado:** alpha (v0.9.0-alpha.0) — editar (dividir, recortar, mover, duplicar, deshacer), texto e imágenes, filtros de color y velocidad por clip, audio con volumen y exportar a MP4. Interfaz estilo editor móvil en el celular y de escritorio en el computador. Ver el [CHANGELOG](CHANGELOG.md).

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
4. [x] Texto y capas de imagen en filas sobre el video (pendiente: video sobre video)
5. [ ] Transiciones, filtros y velocidad (listos: filtros WebGL y velocidad; pendiente: transiciones)
6. [ ] Subtítulos automáticos, quitar fondo, plantillas

## Versiones

El proyecto usa [versionado semántico](https://semver.org/lang/es/) y registra los cambios en el [CHANGELOG](CHANGELOG.md).

### Etapas

| Etapa | Versiones | Qué significa |
|---|---|---|
| **Alpha** (actual) | `0.x.y-alpha.N` | Faltan funciones importantes; puede tener errores y cambiar mucho. |
| **Beta** | `0.x.y-beta.N` | Funciones completas para un uso normal; se pulen detalles y errores. |
| **Estable** | `1.0.0` en adelante | Lista para usar; los cambios que rompen algo suben el número mayor. |

La app muestra una insignia **Alpha** o **Beta** junto a la versión mientras no sea estable.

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
