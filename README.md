<p align="center"><img src="public/logo.svg" width="76" height="76" alt="Logotipo de Motion Studio"></p>

# Motion Studio 1.0.0

[**Abrir Motion Studio**](https://paolognp.github.io/motion-studio/)

**Create without limits. Edit without installations.**

Editor de video multipista en español e inglés que procesa tus medios en el navegador. Puedes montar una secuencia, animar títulos, mezclar audio y descargar el video sin crear una cuenta, subir los originales ni añadir marcas de agua.

[Ver la demo Umbral en MP4](docs/evidence/umbral.mp4) · [Descargar el proyecto editable de prueba](docs/evidence/acceptance.motionstudio) · [Ver su salida WebM](docs/evidence/acceptance.webm) · [Guía de usuario](docs/USER_GUIDE.md)

![Editor con monitor de composición, biblioteca, inspector y pistas de la demo](docs/img/edicion.png)

## Prueba tu primer montaje

1. Abre **Umbral** desde el inicio o crea un proyecto de 1280 × 720 a 30 fps. La demo usa material original y dura ocho segundos.
2. Importa dos videos. Usa **+** para añadirlos a la secuencia o arrástralos a una pista. Abre la miniatura para elegir la entrada y la salida con **I** y **O**.
3. Mueve el cabezal dentro de un clip y pulsa **Ctrl/⌘ K** para dividirlo. Arrastra sus extremos para recortar y usa **V** para moverlo. Con dos clips contiguos, elige el segundo y aplica **Entrada → Fundido cruzado** en el inspector.
4. Superpón una imagen en una pista superior, añade un título y anima su escala con dos fotogramas clave. Añade sonido a una pista de audio y revisa la señal del canal principal.
5. Pulsa **Exportar**. Empieza con WebM, VP8 y Opus a 720p si el equipo lo admite. Inicia el trabajo y descarga el resultado terminado. Reproduce el archivo fuera del editor.
6. Pulsa el nombre del proyecto y elige **Descargar proyecto completo** para conservar la edición y los medios. Puedes comprobar la copia abriéndola desde Inicio.

![Inicio con proyectos, plantillas y acciones rápidas](docs/img/inicio.png)

## Herramientas incluidas

| Espacio | Operaciones disponibles |
| --- | --- |
| Proyectos y medios | Proyectos recientes y favoritos, plantillas editables, biblioteca, etiquetas, carpetas, miniaturas, monitor de origen y revinculación. |
| Edición | Varias secuencias, pistas ordenables, cortes, recortes, intercambio de clips, ajustes ripple, roll, slip y slide, agrupación, imán, marcadores y deshacer. |
| Composición y movimiento | Posición, escala, recorte, rotación, opacidad, máscaras básicas, modos de mezcla, textos, formas, transiciones y claves interpoladas. |
| Color | Efectos ordenables, croma básico y análisis de píxeles mediante histograma, forma de onda, vectorscopio y desfile RGB. |
| Audio | Picos de señal reales, extracción, mezcla por pista, fundidos, panorama, automatización, filtros y control del canal principal. |
| Subtítulos | Creación manual, importación y descarga SRT o VTT, edición de intervalos y texto integrado en la imagen. |
| Media Tools | Conversión y compresión local, recorte, unión, extracción de fotogramas y audio, GIF y creación de proxies. |
| Entrega | Ajustes de resolución, rango, frecuencia y calidad, cola de trabajos, cancelación, reintento y descarga. |

## Instalación y compilación

Para usar una instalación publicada basta un navegador compatible. Para desarrollar necesitas **Node.js 22.12 o posterior y npm 10 o posterior**. La entrega se probó con Node.js 24.24.0 y npm 11.21.3. Desde el directorio que contiene `package.json`, ejecuta lo siguiente.

```sh
npm ci
npm run dev
```

Abre la dirección local que imprime Vite. Para comprobar la compilación con el mismo prefijo de GitHub Pages, detén el servidor de desarrollo y ejecuta los siguientes comandos.

```sh
npm run build
node scripts/serve.mjs
```

Visita [http://127.0.0.1:4231/motion-studio/](http://127.0.0.1:4231/motion-studio/). Sirve el sitio mediante HTTP local o HTTPS. Abrir `index.html` directamente desde el disco impide usar correctamente módulos y trabajadores.

### Publicación en GitHub Pages

Crea un repositorio vacío llamado **motion-studio**. Sube el contenido del paquete fuente, incluida la carpeta oculta `.github/`. En **Settings → Pages**, selecciona **GitHub Actions**. Ejecuta el [flujo de CI y despliegue](.github/workflows/pages.yml) desde la rama `main`. Las actualizaciones de esa rama pueden volver a publicar el sitio.

**Para redistribuir una compilación propia**, ejecuta ambos pasos en este orden cada vez que regeneres `dist/`. El segundo paso incorpora las fuentes y licencias de FFmpeg con verificación SHA-256. El flujo de publicación ya incluye este paso.

```sh
npm run build
node scripts/ffmpeg-sources.mjs
```

La alternativa sin compilación es extraer **Motion-Studio-Pages.zip** en una rama independiente, con `index.html` en la raíz y las carpetas de licencias intactas. La [guía de despliegue](docs/DEPLOYMENT.md) contiene los comandos Git para ambas vías, requisitos del plan, verificación y reutilización de las fuentes descargadas.

## Formatos y límites

| Flujo | Opciones y condiciones |
| --- | --- |
| Video de entrada | MP4, MOV, WebM, Matroska y MPEG-TS según las pistas decodificables. Para AVI u otros archivos rechazados prueba el conversor independiente. |
| Audio de entrada | WAV, MP3, Ogg, M4A, AAC ADTS y FLAC según la capacidad local. |
| Imagen | PNG, JPEG, WebP, GIF como imagen fija y [SVG geométrico validado](docs/SVG.md) convertido a PNG. |
| Video final | WebM con VP8 o VP9 y Opus. MP4 con H.264 y AAC cuando exista una ruta compatible. Se puede omitir el sonido. |
| Otros resultados | GIF animado sin audio, WAV PCM de 16 bits, MP3 y subtítulos SRT o VTT separados. |

El motor comprueba el contenido y las capacidades del dispositivo. La extensión por sí sola no garantiza compatibilidad. La importación normal admite archivos de hasta 1 GiB y FFmpeg.wasm limita el total de entradas a 512 MiB. La decodificación de audio y la salida en memoria pueden imponer límites más bajos. La vista previa admite resolución reducida y proxies. La exportación reconstruye los cuadros con los originales.

El flujo de color es SDR. Los cambios de velocidad afectan al tono de audio. La secuencia usa fps enteros. La vista previa puede saltar actualizaciones bajo carga y la capacidad 4K depende de memoria y códecs. Las pruebas completas se realizaron en **Chromium 143**. Firefox y WebKit solo tuvieron comprobaciones básicas. Consulta [compatibilidad](docs/BROWSER_COMPATIBILITY.md) y [mediciones de rendimiento](docs/PERFORMANCE.md).

![Centro de exportación con parámetros y resultado de un trabajo](docs/img/entrega.png)

## Privacidad y recuperación

El editor guarda el proyecto y sus archivos en IndexedDB mediante Dexie. **Ctrl/⌘ S** crea una versión local. La copia completa `.motionstudio` permite trasladar el montaje con los originales. La copia ligera conserva las referencias, los datos de edición y las vistas previas, y requiere volver a vincular los medios.

Los datos permanecen en el perfil y el origen del navegador, sin cifrado adicional. La limpieza del sitio o la falta de espacio pueden eliminarlos. Haz copias completas en otro dispositivo. Para eliminar un proyecto y sus datos asociados usa el menú de Inicio. Descarga los resultados de la cola antes de cerrar la sesión. El trabajador de servicio guarda los recursos de la aplicación y carga el núcleo WebAssembly bajo demanda. Para preparar el uso sin conexión, abre las herramientas necesarias mientras tengas acceso al sitio.

## Arquitectura

La interfaz React y TypeScript envía operaciones al modelo temporal de `src/core`. Cada clip mantiene una referencia al archivo fuente. Para el monitor y la entrega, el mismo compositor Canvas aplica capas, fotogramas clave y efectos. Web Audio calcula la mezcla. El render final obtiene cada instante a partir de su índice de salida, independientemente de la velocidad del monitor. Mediabunny gestiona los contenedores y WebCodecs procesa las muestras compatibles. FFmpeg.wasm se ejecuta en un trabajador de un hilo para operaciones adicionales.

| Consulta | Documentos |
| --- | --- |
| Diseño | [Arquitectura](docs/ARCHITECTURE.md) · [Motor multimedia](docs/MEDIA_ENGINE.md) · [WebCodecs](docs/WEBCODECS.md) · [FFmpeg](docs/FFMPEG.md) |
| Montaje | [Motor temporal](docs/TIMELINE_ENGINE.md) · [Timecode](docs/TIMECODE.md) · [Reproducción](docs/PLAYBACK.md) · [Proxies](docs/PROXY_WORKFLOW.md) |
| Imagen | [Composición](docs/COMPOSITION.md) · [Claves](docs/KEYFRAMES.md) · [Transiciones](docs/TRANSITIONS.md) · [Efectos](docs/EFFECTS.md) · [Color](docs/COLOR.md) |
| Entrega | [Audio](docs/AUDIO_ENGINE.md) · [Subtítulos](docs/CAPTIONS.md) · [Renderizado](docs/RENDERING.md) · [Exportación](docs/EXPORT.md) |
| Datos | [Formato editable](docs/PROJECT_FORMAT.md) · [Almacenamiento](docs/STORAGE.md) · [Seguridad](docs/SECURITY.md) |

## Pruebas y evidencia

La comprobación de la versión 1.0.0 completó **60 pruebas de Vitest y 12 recorridos de Playwright en Chromium 143**. Para repetir las pruebas multimedia instala también FFmpeg y FFprobe nativos en el equipo de pruebas. Los verificadores externos son independientes del editor.

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run e2e
node tests/rendering/canvas.mjs
```

El [montaje de aceptación](docs/evidence/acceptance.motionstudio) produjo [un WebM de 99 cuadros a 30 fps](docs/evidence/acceptance.webm) con sonido Opus. El [registro de validación](docs/evidence/validation.json) recoge colores, presencia de título e imagen y posición de la señal de audio. La [demo Umbral](docs/evidence/umbral.mp4) es otra composición, con [240 cuadros a 720p y 8 segundos de duración](docs/evidence/umbral.json). Consulta la [guía de pruebas](docs/TESTING.md) para interpretar las tolerancias y reproducir los resultados.

## Evolución, contribuciones y licencias

La [hoja de ruta](docs/ROADMAP.md) prioriza almacenamiento por bloques, proyectos largos y edición vinculada antes de multicámara, seguimiento, transcripción automática, HDR y aceleración WebGPU. Consulta el [historial de cambios](CHANGELOG.md) y la [guía de contribución](CONTRIBUTING.md).

El código y los recursos originales de Motion Studio se distribuyen bajo [MIT](LICENSE). Cada componente externo conserva su propia licencia. Revisa los [avisos de terceros](THIRD_PARTY_NOTICES.md) y las [condiciones del núcleo FFmpeg](docs/FFMPEG-LICENSE.md) antes de distribuir el sitio.
