# Router de canales

Proyecto de Vercel aparte (`joxes-editor`) que reparte una sola dirección entre los canales:

- `joxes-editor.vercel.app/beta/` → build de la rama `main`
- `joxes-editor.vercel.app/alpha/` → build de la rama `alpha`
- `joxes-editor.vercel.app/` → redirige a `/beta/`

No tiene código: solo `vercel.json` con las reescrituras.
