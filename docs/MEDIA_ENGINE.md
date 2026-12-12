# Motor multimedia y decisiones de diseño

Motion Studio separa el archivo, los metadatos y las instancias de un clip. La interfaz despacha operaciones sobre un modelo serializable. Los módulos de `src/core` no importan React. El documento editable apunta a los medios por identificador. El renderizador recibe una instantánea del montaje y un mapa de objetos Blob de solo lectura.

## Ingreso de medios

```mermaid
flowchart TD
  A["Archivo local"] --> B{"¿Subtítulos?"}
  B -->|Sí| C["Cues a fotogramas"]
  B -->|No| D{"¿Imagen?"}
  D -->|Sí| E["Validar y decodificar"]
  D -->|No| F["Examinar contenedor y pistas"]
  F --> G["Probar decodificación visual"]
  F --> H["Decodificar PCM y medir picos"]
  G --> I["Miniatura y metadatos"]
  H --> I
  E --> I
  I --> J["Biblioteca y Blob en IndexedDB"]
  J --> K["Clip con referencia"]
  C --> K
```

El sondeo de video exige abrir una muestra. El audio se comprueba durante la importación. Un MP4 puede incluir una pista ilegible en el navegador aun cuando se reproduzca en otra aplicación. Para un archivo rechazado prueba **Media Tools** de forma independiente. Esta herramienta inspecciona las pistas con FFmpeg.wasm y ofrece convertirlas. La selección de archivos del sistema puede requerir mostrar «Todos los archivos» para formatos poco comunes.

| Familia | Decisión de la versión 1 |
|---|---|
| MP4, MOV, WebM y Matroska | El lector admite contenedores MP4, QTFF, WebM y Matroska y también MPEG-TS. Se usa la pista principal de cada tipo. La rotación la resuelve CanvasSink. La disponibilidad de H.264, VP8, VP9, AAC y Opus depende del navegador, el perfil y el equipo. |
| AVI | Sin lector directo en la biblioteca. El conversor puede intentarlo si su compilación reconoce el códec. |
| WAV, MP3, Ogg, M4A, AAC ADTS y FLAC | Pista principal, señal PCM y picos reales. El límite de PCM y los códecs se detallan en [Audio](AUDIO_ENGINE.md). |
| PNG, JPEG, WebP, GIF | Se examinan firmas binarias y se abre ImageBitmap. GIF y otras imágenes animadas se tratan como una imagen fija. |
| SVG | Solo el [subconjunto geométrico](SVG.md) validado y convertido a PNG. Se conserva el PNG como fuente de edición. |
| SRT y WebVTT | [Texto plano e intervalos](CAPTIONS.md). La aplicación no ejecuta las etiquetas. |
| Series de fotografías | Se pueden colocar como imágenes individuales. No se reconocen automáticamente como una secuencia de fotogramas. |

## Elección de tecnologías

Los enlaces de esta tabla identifican las referencias técnicas consultadas. El inventario con versiones y licencias efectivamente empaquetadas está en [avisos de terceros](../THIRD_PARTY_NOTICES.md). Las API del navegador se usan como capacidades de plataforma. No se incluyen ejecutables de los navegadores.

| Candidato | Uso y criterio |
|---|---|
| [React](https://react.dev/learn), [TypeScript estricto](https://www.typescriptlang.org/tsconfig/strict.html), [Vite](https://vite.dev/guide/) | Interfaz modular, tipos estáticos y generación de archivos relativos. La división de código separa la carga inicial, la edición, el exportador y las herramientas. |
| [Dexie](https://dexie.org/docs/Tutorial/Getting-started), [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API), [Zod](https://zod.dev/) | Transacciones, índices y validación del contenedor importado. El modo sin compilación dinámica de Zod respeta la política CSP. |
| [WebCodecs](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API/Using_the_WebCodecs_API) y [Mediabunny](https://mediabunny.dev/guide/media-sinks) | WebCodecs procesa muestras y paquetes. Mediabunny resuelve lectura, PTS y multiplexación de dos contenedores de video. La prueba de capacidad se repite al cambiar la configuración. |
| [Canvas 2D](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement) y [Web Audio](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) | Reglas comunes para monitor y exportación. El audio final se calcula en un [contexto fuera de línea](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext). |
| [FFmpeg.wasm](https://ffmpegwasm.netlify.app/docs/faq/) y [workers](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API) | Herramientas locales, proxies y rutas de exportación opcionales en un worker de un hilo. El tamaño del módulo y el consumo de memoria motivan la carga diferida. Ver [condiciones de distribución](FFMPEG-LICENSE.md). |
| [Lucide](https://lucide.dev/license), Inter, IBM Plex Mono | Iconografía y fuentes locales. Las licencias tipográficas OFL se incluyen al compilar. |
| [Vitest](https://vitest.dev/guide/), [Playwright](https://playwright.dev/docs/browsers), [ESLint](https://eslint.org/docs/latest/use/getting-started), [Prettier](https://prettier.io/docs/install) | Verificación del núcleo, interacción con navegadores, análisis estático y formato. |

## Alternativas consideradas

- [Tailwind](https://tailwindcss.com/docs/installation/using-vite) y [Zustand](https://github.com/pmndrs/zustand), MIT. CSS con variables controla paneles y temas. Un único propietario del estado editable y sus instantáneas reduce la cantidad de mecanismos de escritura.
- [MP4Box.js](https://github.com/gpac/mp4box.js), BSD-3-Clause, resuelve ISOBMFF. Se eligió un lector común para MP4 y WebM. [WaveSurfer.js](https://github.com/katspaugh/wavesurfer.js), BSD-3-Clause, resulta útil para reproductores de onda. El editor necesita compartir la misma señal PCM analizada por la mezcla y recortar picos por ventana.
- [PixiJS](https://github.com/pixijs/pixijs), MIT, [WebGL](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API), [OffscreenCanvas](https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas) y [WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API) son vías de optimización. Se evita mantener dos grafos visuales. Un compositor acelerado necesita pruebas de paridad y recuperación de contexto. El navegador y las bibliotecas deciden la aceleración interna.
- [Remotion](https://www.remotion.dev/docs/license) tiene condiciones propias según el tipo de usuario y uso. No se redistribuye en esta versión. El motor opera sobre datos y no depende de componentes React para crear fotogramas.
- [OPFS](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system) puede ayudar en renderizados grandes. La cuota, la portabilidad y los permisos de [File System Access](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API) requieren rutas alternativas. La primera versión usa IndexedDB, carga de archivos y descargas estándar. [Media Source Extensions](https://developer.mozilla.org/en-US/docs/Web/API/Media_Source_Extensions_API) tiene más utilidad para flujos segmentados. Aquí las fuentes son archivos locales con acceso por tiempo.

## Extensión local

Un analizador futuro debe recibir únicamente los medios seleccionados, su intervalo, una señal de cancelación y un observador de progreso. Debe devolver propuestas serializables de marcadores o clips. La confirmación aplica las propuestas en un único comando reversible. La detección actual de [cortes](SCENES.md) y de silencios usa cálculos de señal reproducibles. Los modelos de transcripción, separación de personas y estabilización exigirían medir licencia, memoria, latencia y calidad por idioma y dispositivo. Los datos no abandonan el navegador por decisión del editor.
