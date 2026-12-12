# Procesamiento local con FFmpeg.wasm

## Uso

Desde Inicio, pulse **Convertir archivos** y seleccione **Disco** para procesar un archivo sin añadirlo a un proyecto. Desde el editor, **Media Tools** admite también fuentes de la biblioteca. Se puede importar aquí un archivo que el navegador no reproduce y comprobar si esta compilación de FFmpeg lo abre. Tras procesar, use **Descargar** y, si lo desea, importe el resultado. La edición de la secuencia se exporta desde **Entrega**.

| Herramienta | Operación efectiva |
| --- | --- |
| Convertir video, comprimir | Recodifica a MP4 H.264/AAC o WebM VP8/Vorbis. La tasa indicada es un objetivo. Un archivo pequeño puede crecer. |
| Recortar | Busca el inicio en segundos y recodifica el intervalo. La duración disponible limita el resultado. |
| Unir videos | Adapta dos fuentes a un mismo lienzo y frecuencia. Normaliza el audio a estéreo de 48 kHz y añade silencio si una fuente carece de audio. |
| Extraer o convertir audio | Selecciona la primera pista de sonido y codifica WAV PCM de 16 bits, MP3, FLAC u Ogg Vorbis. Vorbis usa 48 kHz. |
| Sustituir o quitar audio | Asigna audio externo con relleno de silencio, o excluye el sonido. |
| Crear GIF | Calcula una paleta y la aplica en una segunda pasada. Bucle sin audio. |
| Fotograma y miniatura | Obtiene una imagen PNG o JPEG en el instante elegido, con ancho ajustable para miniaturas. |
| Resolución, relación de aspecto | La primera escala hasta rellenar. La segunda encaja la imagen en un lienzo con bandas. |
| Proxies | Genera copias WebM VP8 sin audio. Consulte [el flujo de proxies](PROXY_WORKFLOW.md). |

## Implementación

`src/core/ffmpeg.ts` crea argumentos a partir de un conjunto cerrado de operaciones, valida dimensiones y rangos, limita los protocolos de entrada a archivos del sistema virtual y desmonta el proceso al finalizar o cancelar. No interpreta nombres de medios como comandos. El código se carga en el navegador mediante importación diferida. Los paquetes fijados son `@ffmpeg/ffmpeg 0.12.15` y `@ffmpeg/core 0.12.10` en modo ESM de un hilo. El navegador necesita WebAssembly SIMD, BigInt y trabajadores de tipo módulo. No se requiere SharedArrayBuffer ni aislamiento entre orígenes. La variante se comprobó en Chromium 143.

```mermaid
flowchart TD
  A["Uno o dos Blob locales"] --> B["Worker y WORKERFS"]
  B --> C["Analizar pistas con ffprobe"]
  C --> D{"¿Son aptas?"}
  D -->|Sí| E["Filtros y codificación"]
  D -->|No| X["Error y liberación"]
  E --> F["Archivo temporal en MEMFS"]
  F --> G{"¿Códecs y pistas correctos?"}
  G -->|No| X
  G -->|Sí| H["Blob de descarga o proxy"]
  H --> I["Terminar worker"]
```

El Worker de Vite, `wasm/ffmpeg-core.js` y `wasm/ffmpeg-core.wasm` se sirven desde el mismo subdirectorio que la aplicación. El núcleo WASM mide 32 232 419 bytes antes de la compresión HTTP. El primer uso requiere que el recurso esté disponible. Cargar la portada sin haber usado FFmpeg no garantiza su disponibilidad sin red. El montaje de solo lectura con WORKERFS evita copiar entradas completas al sistema virtual de memoria. Si el montaje no está disponible se usa una copia.

El contenedor ffprobe de esta versión puede devolver −1 incluso tras una salida válida. Se exige que produzca JSON legible con pistas. Para la conversión se exige código de salida cero, datos no vacíos y una nueva lectura que verifica el tipo de pista y su códec. Se comprueban las dimensiones de los lienzos reescalados y concatenados. Los segundos que informa el proceso indican avance efectivo cuando existe, sin suponer que el cociente respecto de la duración de entrada sea un porcentaje de finalización.

**Entrega** también puede usar este módulo para añadir AAC a video H.264 sin recomprimir la imagen, convertir un WebM intermedio a MP4 o GIF o codificar la mezcla WAV en MP3. El renderizado de la línea de tiempo se describe en [RENDERING.md](RENDERING.md). WebM en **Entrega** usa Opus con WebCodecs. La codificación Opus estéreo del núcleo WASM se detuvo durante la evaluación, por lo que **Media Tools** usa Vorbis para el audio de WebM y Ogg.

## Límites

El módulo admite hasta dos entradas y 512 MiB en conjunto. La salida se almacena en memoria y necesita margen adicional. Una imagen de entrada superior a 9 megapíxeles, un lado superior a 8192 px o un lienzo de salida superior a 9 megapíxeles se rechazan en las comprobaciones respectivas. La interfaz limita el GIF a 30 s, 30 fps y 1280 px de ancho. Se verifica un presupuesto de 300 millones de píxeles acumulados para la animación y unos 2,07 megapíxeles por imagen estimada. Un dispositivo puede agotar sus recursos antes. La carga del worker tiene 90 s de margen y una operación puede durar hasta 30 minutos. Para proyectos grandes, use intervalos cortos. Las herramientas descartan capítulos, pistas secundarias y metadatos globales de origen. No garantizan conservar HDR, colorimetría especializada ni audio multicanal.

## Reproducción de la prueba

Además de las dependencias npm, instale FFmpeg nativo con libx264, libvpx y libopus, ffprobe y Chromium de Playwright para las pruebas externas. El usuario final del editor no necesita esas instalaciones.

```sh
npm ci
npm run prepare:assets
npx playwright install chromium
node scripts/test-ffmpeg.mjs
npm run build
npx playwright test tests/e2e/tools.spec.ts
```

Si usa otro Chromium, puede definir `CHROMIUM_PATH` con la ruta del ejecutable. La prueba de integración crea un patrón de 320 × 180 a 24 fps durante 1 s con un tono de 520 Hz y derivados deterministas. El núcleo se consulta con `-version`, `-encoders`, `-decoders`, `-muxers` y `-filters`. Cada archivo vuelve a abrirse fuera del navegador con ffprobe y se decodifica con `ffmpeg -xerror`. La tolerancia para duración de los archivos temporales es inferior a 120 ms por el relleno de códecs y el redondeo de tiempos. Las imágenes fijas no se juzgan por su duración.

La ejecución registrada en [ffmpeg-smoke.txt](evidence/ffmpeg-smoke.txt) produjo **21 salidas válidas**, una cancelación y el rechazo de un archivo dañado. El recorte solicitado de 0,50 s produjo 0,50 s. La unión de dos segmentos de 1 s produjo 2,000 s en MP4 y 2,003 s en WebM. Los tiempos de la última columna incluyen preparación del worker, transferencia, codificación y validación externa. No constituyen una previsión de rendimiento en otros equipos.

La prueba de interfaz crea un video propio de 1280 × 720, extrae un PNG desde Inicio y comprueba creación, descarga, inspección externa, persistencia tras recargar y eliminación de un proxy desde el proyecto. Se ejecutó contra la versión estática en `/motion-studio/`.

## Referencias

- [Uso de ESM con Vite](https://ffmpegwasm.netlify.app/docs/getting-started/usage/)
- [API de la clase FFmpeg](https://ffmpegwasm.netlify.app/docs/api/ffmpeg/classes/ffmpeg/)
- [Filtros de FFmpeg](https://ffmpeg.org/ffmpeg-filters.html)
- [ffprobe](https://ffmpeg.org/ffprobe.html)
- [Licencias, código fuente y redistribución](FFMPEG-LICENSE.md)
