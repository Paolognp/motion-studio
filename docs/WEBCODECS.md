# WebCodecs y contenedores

Motion Studio utiliza Mediabunny 1.66.7 para leer contenedores, asociar marcas temporales y volver a multiplexar los paquetes. El navegador suministra la implementación de los códecs. Una extensión de archivo no garantiza que el dispositivo lo pueda decodificar.

## Selección de ruta

```mermaid
flowchart TD
    A["Ajustes y originales"] --> B{"¿Solo sonido?"}
    B -->|Sí| C["Mezcla PCM"]
    C --> D["WAV de 16 bits"]
    D -->|Opcional| E["MP3 con FFmpeg"]
    B -->|No| F{"¿MP4 con AVC disponible?"}
    F -->|Sí| G["H.264 con WebCodecs"]
    G --> H{"¿Falta codificador AAC?"}
    H -->|Sí, con audio| I["Copiar H.264 y codificar AAC en WASM"]
    H -->|No o sin audio| J["MP4 directo"]
    F -->|No| K["VP8 o VP9 y Opus si hay audio"]
    K --> L["WebM"]
    L -->|Opcional| M["GIF o conversión MP4 con FFmpeg"]
```

La comprobación usa `canEncodeVideo` y `canEncodeAudio` a partir de la resolución, frecuencia, canales y bitrate solicitados. Para video se solicita modo de latencia orientado a calidad, con intervalos de dos segundos entre fotogramas clave. La plataforma decide la aceleración. Si no existe una ruta de video compatible, la aplicación informa el motivo y desactiva el inicio de ese trabajo. Las funciones de conversión de archivos compatibles de Media Tools ofrecen otra vía de preparación.

En MP4 con audio y codificador AVC disponible se prefiere AAC nativo. Si falta, se genera primero el flujo H.264 en MP4 y se usa la mezcla WAV para que FFmpeg copie el video ya codificado y produzca AAC. Esta rama se verificó en Chromium 143 con AAC nativo ausente. La codificación AAC nativa y la ruta de respaldo VP8 a MP4 cuando falta AVC requieren más pruebas por plataforma. La segunda ruta vuelve a comprimir el video y puede reducir la calidad.

La API exige un contexto seguro en los navegadores habituales. Use HTTPS o un servidor en localhost. En ausencia de WebCodecs, la edición de títulos e imágenes y las herramientas independientes de FFmpeg pueden seguir utilizándose si los demás requisitos están disponibles. No hay renderizador de secuencias de video completo solo con FFmpeg en esta versión.

## Decodificación y recursos

Los lectores de [decoder.ts](../src/core/decoder.ts) consumen un Blob local. Cada aparición simultánea de un archivo tiene un cursor independiente. El `CanvasSink` procesa las muestras en orden de presentación y reutiliza superficies. Los cambios de posición importantes abren un nuevo recorrido. El lector termina su iterador y llama a `Input.dispose()` cuando el clip deja de estar activo. Los mapas de bits se cierran y se eliminan al salir de escena.

El flujo de [export.ts](../src/core/export.ts) usa `CanvasSource` para construir muestras con marcas temporales y duración explícitas. El encapsulado de Mediabunny administra la vida de las muestras del lienzo. Las muestras que se abren de forma directa para validar el archivo se cierran con `close()`.

## Referencias técnicas

- [WebCodecs, borrador de especificación del W3C](https://www.w3.org/TR/webcodecs/)
- [WebCodecs en MDN](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API)
- [Comprobación de configuraciones de video en MDN](https://developer.mozilla.org/en-US/docs/Web/API/VideoEncoder/isConfigSupported_static)
- [Mediabunny, lectura de muestras](https://mediabunny.dev/guide/media-sinks)
- [Mediabunny, escritura y multiplexación](https://mediabunny.dev/guide/writing-media-files)
- [Mediabunny, fuentes de video y audio](https://mediabunny.dev/guide/media-sources)

La versión de Mediabunny se fija con npm. El paquete incluye el código fuente y la licencia MPL-2.0. Consulte también [los avisos de terceros](../THIRD_PARTY_NOTICES.md) y [las condiciones de la compilación WASM](FFMPEG-LICENSE.md).
