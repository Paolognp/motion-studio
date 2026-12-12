# Centro de exportación

## Crear un archivo

1. Abra el proyecto y seleccione la secuencia que quiere entregar. Revise los títulos, los límites y el estado de los canales del mezclador.
2. Pulse **Exportar**. El ajuste inicial conserva resolución y fps de la secuencia y usa WebM con VP8. Al elegir un formato se muestra el método compatible con su navegador.
3. Elija todo el montaje o indique los fotogramas inicial y final de la secuencia. El último es exclusivo. A 30 fps, el intervalo de 60 a 150 dura tres segundos.
4. Ajuste resolución, frecuencia y bitrate. Los niveles de calidad cambian el bitrate objetivo. El tamaño final depende del codificador y del contenido. Cambiar la relación de aspecto añade bandas de relleno.
5. Use **Exportar ahora** para procesar la cola en orden o **Añadir a cola** para preparar varios trabajos. Cada entrada usa la edición capturada al añadirse.
6. Descargue cada resultado terminado antes de cambiar de proyecto, recargar o cerrar la pestaña. La cola y sus resultados solo viven durante la sesión del proyecto.

Los perfiles incluidos cubren YouTube, Shorts, Reels, TikTok, horizontal y vertical, compresión, WAV y GIF. El icono junto a **Preajuste** guarda hasta 20 configuraciones personales en las preferencias locales. El nombre de archivo, la selección temporal y los archivos de origen quedan fuera de ese perfil. Para eliminarlo, selecciónelo y pulse el icono de marcador con signo menos.

| Destino | Video | Audio | Condiciones |
|---|---|---|---|
| WebM | VP8 o VP9 | Opus a 48 kHz, opcional | WebCodecs para las pistas solicitadas |
| MP4 | H.264 | AAC opcional | AVC y AAC nativos o [rutas alternativas](WEBCODECS.md) |
| WAV | Sin imagen | PCM firmado de 16 bits | Mezcla Web Audio |
| MP3 | Sin imagen | MP3 | Mezcla PCM y FFmpeg.wasm |
| GIF | Paleta animada | Sin audio | Intermedio WebM VP8 y dos pasos de FFmpeg |

La banda sonora puede ser estéreo o mono. Mono promedia ambos canales. WAV, MP3 y MP4 aceptan 44,1 y 48 kHz cuando los códecs admiten la combinación. Si no hay fuente de audio, los videos salen sin pista de sonido. Una mezcla silenciada puede generar una pista silenciosa. El usuario recibe una advertencia si el pico de la mezcla detectada alcanza 0 dBFS.

Los subtítulos visibles se integran en los píxeles. La entrega de texto independiente se gestiona en el módulo de subtítulos. No se añade marca de agua.

## Cola y cancelación

```mermaid
flowchart TD
    A["Pendiente"] --> B["Preparar y validar"]
    B --> C["Mezclar y codificar"]
    C --> D["Multiplexar"]
    D --> E["Comprobar salida"]
    E --> F["Descargar"]
    B --> G["Error o cancelación"]
    C --> G
    D --> G
    E --> G
    G -->|Reintentar| A
```

Solo se procesa un trabajo a la vez. El progreso determinado corresponde a los fotogramas realmente entregados al codificador. El tiempo restante orientativo de esa fase usa la tasa media medida desde el inicio del trabajo. Las etapas sin conteo muestran progreso indeterminado. La cancelación se comprueba entre muestras y etapas. Al usar FFmpeg se termina su worker.

## Límites operativos

- Rango no vacío con clips y todos los originales enlazados. Los proxies no se usan en la entrega.
- Ancho y alto pares entre 16 y 4096 píxeles. Máximo de 8 294 400 píxeles. La validación del codificador todavía puede impedir 4K.
- Entre 1 y 120 fps en el motor y valores usuales en la interfaz. Video de 100 a 100 000 kb/s y audio de 32 a 320 kb/s, sujetos a la plataforma.
- Máximo estimado de 480 MiB para el flujo de video calculado según el bitrate solicitado. Mezcla estéreo de hasta 192 MiB de PCM. El límite de mezcla equivale aproximadamente a 524 s a 48 kHz.
- GIF limitado a 30 s, 30 fps, 921 600 píxeles por cuadro y 276 480 000 píxeles acumulados. Para un GIF más largo, reduzca antes la resolución o los fps.
- Las operaciones de FFmpeg admiten hasta 512 MiB de entradas combinadas. Las exportaciones grandes y el almacenamiento simultáneo de varios resultados requieren memoria adicional. Reduzca el intervalo o retire resultados descargados si el dispositivo agota sus recursos.

Consulte [el algoritmo de renderizado](RENDERING.md), [las mediciones](PERFORMANCE.md) y [la mezcla sonora](AUDIO_ENGINE.md).

## Prueba de extremo a extremo

Después de compilar la aplicación e instalar Chromium para Playwright, ejecute `npx playwright test deliver.spec.ts`. La prueba abre el sitio estático bajo `/motion-studio/`, rechaza un rango inválido, añade trabajos de 15 y 30 fotogramas, cancela y reintenta el primero y descarga su WebM. Una página independiente carga la descarga en un elemento de video, llega al final y comprueba 1280 × 720 y 0,5 s. Finalmente se recarga el proyecto, se verifica el preajuste local y se comprueba que la cola anterior se ha liberado.
