# Publicación en GitHub Pages

La prueba de distribución usa un servidor local que solo sirve la carpeta compilada desde `/motion-studio/`. El proyecto no se ha publicado en GitHub. Una vez que el propietario suba la rama principal con el flujo habilitado, cada actualización de esa rama puede publicar el sitio.

## Opción A · Código fuente y GitHub Actions

1. En GitHub crea un repositorio vacío llamado **motion-studio**. No agregues un README automático. Elige la visibilidad adecuada. Según [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages), GitHub Free permite Pages en repositorios públicos. La disponibilidad en privados depende de planes como Pro, Team o Enterprise y de las políticas del propietario. Comprueba por separado quién puede visitar el sitio.
2. Descomprime **Motion-Studio-1.0.0.zip** en una carpeta vacía. Entra al directorio que contiene `package.json`, `.github` y `README.md`. Comprueba que se incluyan los archivos ocultos. No añadas material privado a `public/` ni a los archivos de evidencia.
3. Sustituye TU_USUARIO por el propietario del repositorio y ejecuta estos comandos desde esa carpeta. Si quieres verificar la compilación antes de publicar, ejecuta primero `npm ci`, `npm test` y `npm run build`.

```sh
git init -b main
git add .
git commit -m "Publicar Motion Studio 1.0.0"
git remote add origin https://github.com/TU_USUARIO/motion-studio.git
git push -u origin main
```

4. Abre **Settings → Pages → Build and deployment → Source → GitHub Actions**. Permite la ejecución de las acciones oficiales si tu organización las restringe. El primer push puede haber iniciado el flujo antes de habilitar Pages.
5. En **Actions → Motion Studio · CI y Pages → Run workflow**, selecciona **main** y pulsa **Run workflow**. Revisa los trabajos build y deploy. Si el entorno github-pages tiene protección, sigue la política de aprobación que hayas configurado.
6. Abre la URL indicada por deploy, normalmente [https://TU_USUARIO.github.io/motion-studio/](https://TU_USUARIO.github.io/motion-studio/). Comprueba el recorrido de verificación de esta guía.

```mermaid
flowchart TD
  A["Push, PR o ejecución manual"] --> B["npm ci, tipos, ESLint y Vitest"]
  B --> C["Preparar recursos y compilar"]
  C --> D["Validar bajo /motion-studio/"]
  D --> E{"¿Rama main fuera de PR?"}
  E -->|No| F["Finalizar validación"]
  E -->|Sí| G["Verificar fuentes de FFmpeg"]
  G --> H["Artefacto de Pages"]
  H --> I["Despliegue con OIDC"]
```

El [workflow](../.github/workflows/pages.yml) usa Node 24 y permisos de escritura de Pages e identidad únicamente en el trabajo de despliegue. El trabajo de compilación instala FFmpeg nativo como verificador independiente y Playwright para las pruebas. El sitio final usa los componentes del navegador. Las dependencias npm se fijan con lockfile e integridad. La compilación comprueba SHA-256 del núcleo ESM y del WebAssembly. Para publicar, el paso posterior añade el código fuente de los componentes redistribuidos. Si una descarga o una huella falla, revisa [la procedencia](FFMPEG-LICENSE.md) antes de cambiar el manifiesto.

## Opción B · Publicar la compilación ya preparada

1. Crea el repositorio **motion-studio** o usa una rama de publicación separada. Si vas a reutilizar un repositorio existente, no reemplaces su rama de código fuente. Evita combinar las dos estrategias de despliegue.
2. Extrae **Motion-Studio-Pages.zip** en una carpeta vacía. Debe quedar `index.html` en la raíz junto a `.nojekyll`, `assets/`, `licenses/`, `wasm/`, `manifest.webmanifest`, iconos y `sw.js`. No subas el ZIP como si fuese el sitio. Usa Git o GitHub Desktop para conservar los archivos ocultos y admitir el tamaño del núcleo.
3. Para crear una rama de distribución independiente desde la carpeta recién extraída usa estos comandos. El destino remoto debe carecer de esa rama.

```sh
git init -b gh-pages
git add .
git commit -m "Publicar compilación estática de Motion Studio 1.0.0"
git remote add origin https://github.com/TU_USUARIO/motion-studio.git
git push -u origin gh-pages
```

4. Elige **Settings → Pages → Deploy from a branch → gh-pages → / (root) → Save**. Espera a que termine el despliegue de Pages.
5. Abre la misma URL y verifica que las descargas de licencias estén disponibles. No se requiere compilar en tu equipo.

## Reproducción local de la publicación

```sh
npm ci
npm run build
node scripts/ffmpeg-sources.mjs
node scripts/serve.mjs
```

Abre [http://127.0.0.1:4231/motion-studio/](http://127.0.0.1:4231/motion-studio/). Para reutilizar los 18 archivos del ZIP estático, apunta la variable de entorno `FFMPEG_SOURCE_CACHE` a la carpeta extraída `licenses/ffmpeg/sources` antes del tercer comando. El editor se puede probar antes de ese paso. La distribución pública debe conservar las fuentes y avisos.

Para comprobar únicamente el ZIP estático, descomprímelo en una carpeta **motion-studio** y ejecuta `python3 -m http.server 8080 --bind 127.0.0.1` desde su directorio padre. Abre [http://127.0.0.1:8080/motion-studio/](http://127.0.0.1:8080/motion-studio/). La apertura directa con file:// carece de un origen web adecuado.

## Verificación de la publicación

- Abre la demo y comprueba la duración de ocho segundos, cinco pistas y audio. Cambia un título, guarda y recarga sin quitar el fragmento de la URL.
- Descarga un WebM y comprueba su reproducción externa. Prueba Media Tools con un fotograma. En la pestaña de red deberían cargarse los archivos de `wasm/` desde el mismo sitio. Verifica el tipo MIME de WebAssembly.
- Descarga una copia completa e impórtala como proyecto nuevo. Verifica que los clips siguen editables.
- Espera a que se instale el trabajador, vuelve a cargar y prueba la edición sin conexión. El núcleo de FFmpeg queda en caché bajo demanda. Tras una actualización, cierra todas las pestañas antiguas y vuelve a abrir. Si un recurso se corrompe, elimina la caché de la app, mantén IndexedDB y confirma antes que tienes copias.

El sitio usa la base relativa de [Vite](https://vite.dev/guide/static-deploy), trabajadores ESM locales e identificadores de proyecto tras `#`. No requiere reescribir URLs ni establecer encabezados de aislamiento. El archivo de publicación se mantuvo por debajo de los [límites publicados](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) en las pruebas locales. Comprueba de nuevo tamaño, permisos y políticas de uso antes de cambiar de plan. Consulta también [flujos personalizados de Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).
