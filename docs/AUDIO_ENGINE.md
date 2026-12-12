# Sonido, mezcla y análisis local

En **Audio**, reproduce la secuencia para ver los picos de cada pista y de la salida. Selecciona un clip de audio o un video con sonido para trabajar con sus fundidos y su automatización en el inspector. Los controles de la pista afectan al conjunto de clips que pasan por ese canal. El control de volumen del monitor solo cambia la escucha.

Para evitar distorsión, empieza con ganancia moderada en cada pista. Si el medidor alcanza 0 dBFS, reduce el nivel antes de activar el limitador. La normalización y la detección de silencios se aplican a la sección recortada de la fuente.

## Ingesta y análisis

```mermaid
flowchart TD
  F["Archivo local"] --> I["Inspección del contenedor"]
  I --> V["Pista principal de video"]
  I --> A["Pista principal de audio"]
  V --> T["Origen temporal y miniatura"]
  A --> D["AudioBufferSink"]
  A --> N["Alternativa nativa acotada"]
  T --> P["PCM alineado por PTS"]
  D --> P
  N --> P
  P --> W["Picos y miniatura de audio"]
  P --> C["Caché PCM en memoria"]
  W --> B["Metadatos en IndexedDB"]
  F --> B
```

`src/core/import.ts` abre un Blob de lectura local. Mediabunny identifica el contenedor, el códec, los canales y la frecuencia. La lista de formatos excluye las listas de reproducción HLS. Una extensión por sí sola nunca determina la compatibilidad. La importación exige una decodificación real de imagen o video y, si hay audio, la lectura de PCM. Se acepta una pista principal de cada tipo. Si un archivo multimedia contiene un códec de audio ilegible, conviértelo con las herramientas locales antes de reintentar.

El instante cero coincide con la primera marca de presentación de la pista de video o, para una fuente sonora, de audio. Si el audio comienza tarde, queda silencio al principio. Las muestras anteriores al origen se recortan. El motor corrige pequeñas discontinuidades entre bloques, de hasta un milisegundo, frecuentes por el redondeo de marcas en Matroska. El priming y el relleno del codificador pueden modificar los extremos de AAC, MP3 y Opus.

La representación reducida de la onda usa el máximo absoluto de todos los canales en cada intervalo. Se guardan hasta 8192 valores por recurso, redondeados a cuatro decimales. La referencia para clips cortos son 80 intervalos por segundo con un mínimo de 128, siempre que existan suficientes muestras. La línea de tiempo agrega los picos cubiertos por cada píxel visible teniendo en cuenta el zoom, la entrada y la velocidad. La miniatura de audio se dibuja a partir de esos mismos valores. Al ampliar mucho un clip largo, la resolución queda limitada por el resumen.

## Grafo común de escucha y exportación

```mermaid
flowchart TD
  A["Fuente A con entrada y velocidad"] --> CA["Canal de clip A"]
  B["Fuente B con entrada y velocidad"] --> CB["Canal de clip B"]
  CA --> P["Bus de pista"]
  CB --> P
  P --> M["Master"]
  Q["Otras pistas activas"] --> M
  M --> L["Techo de muestra opcional"]
  L --> R["Escucha en AudioContext"]
  L --> O["Mezcla en OfflineAudioContext"]
  R --> V["Volumen del monitor"]
  O --> E["PCM hacia el codificador"]
  P --> T["Medidores en vivo"]
  L --> T
```

`src/core/audio.ts` reconstruye el mismo grafo en ambos contextos. Cada canal aplica ganancia y panorámica, filtros, ecualización, compresor opcional y envolvente. Los cambios entre fotogramas de ganancia y panorámica usan automatización de Web Audio. El motor evalúa las curvas no lineales por tramos, hasta 256 subdivisiones por intervalo entre claves. El modo Hold mantiene el valor hasta la siguiente clave.

| Control | Comportamiento |
| --- | --- |
| Ganancia | Factor lineal de 0 a 4. Una ganancia de 1 equivale a 0 dB. |
| Panorámica | De −1 a 1 con bus estéreo explícito. El contenido multicanal se reduce a estéreo. |
| Filtros | Pasaaltos y pasabajos. Se omiten en 0 Hz y 20 kHz, respectivamente. |
| Graves y agudos | Filtros de estantería en 200 Hz y 4 kHz con ajuste de ±18 dB. |
| Compresor | Umbral de −20 dB, rodilla de 10 dB, relación de 4 a 1, ataque de 5 ms y liberación de 160 ms. |
| Fundidos | Duración en fotogramas de secuencia. Si se cruzan las rampas, se usa el menor de ambos valores de ganancia. |
| Disolución | El clip entrante usa la curva visual de entrada. El anterior recibe la ganancia complementaria si el solapamiento coincide con la transición. En otros cruces se suman las señales según sus niveles. |
| Silencio y Solo | Silenciar tiene prioridad. Una pista en Solo excluye del audio a las demás pistas sin Solo. Ocultar imagen mantiene el sonido. |
| Limitador | Techo duro opcional de ±0,98 en el Master. Puede introducir distorsión. La salida codificada con pérdida aún puede presentar picos entre muestras. |

## Reloj y duración

Se procesa el intervalo semiabierto `[desde, hasta)` de la secuencia. Para un clip activo al comenzar la exportación, la entrada del buffer en segundos se obtiene con `(offset + (desde - inicio) * velocidad) / fps`. El clip que empieza más adelante se programa con su propio retardo. La velocidad cambia el tono al modificar `playbackRate`. Por ejemplo, una señal de 441 Hz reproducida al doble se oye a 882 Hz.

La escucha usa `AudioContext.currentTime`, con una preparación inicial de 50 ms después de cargar el PCM. En un dispositivo lento pueden omitirse fotogramas de vista previa. El dispositivo de salida, el navegador y los compresores también introducen latencia. Una exportación parcial arranca los filtros sin el historial anterior al rango. Evita cortes justo durante un transitorio si el efecto tiene una cola audible.

El render sin conexión produce `round((hasta - desde) * frecuencia / fps)` muestras por canal. La programación comparte el origen y el final con el compositor de video. Una pista silenciada sigue siendo una decisión de edición válida. Si no hay fuentes sonoras, el exportador puede omitir la pista de audio.

## Medición y herramientas

- El medidor toma el mayor pico absoluto de dos analizadores independientes, uno por canal, en ventanas de 2048 muestras. Se muestra `20 × log10(pico)` en dBFS, con un mínimo gráfico de −60 dBFS. La lectura periódica puede perder picos breves. La escala mide muestras, no sonoridad integrada ni pico verdadero.
- **Pico a −3 dBFS** mide el máximo absoluto antes de los efectos en la sección original seleccionada. Aplica `min(4, 10^(-3/20) / pico)` al volumen del clip. Con ganancia animada, el botón queda deshabilitado para proteger las claves. Otros procesadores y la suma de pistas pueden alterar el pico final.
- **Marcar silencios** busca intervalos consecutivos por debajo de −45 dBFS en todos los canales, de al menos medio segundo al ritmo efectivo de la secuencia. Añade hasta 200 marcadores por operación, evita duplicados de categoría y fotograma y conserva intacto el audio. Este umbral puede identificar como silencio música tenue o ruido de fondo.
- La reverberación, la conservación de tono al variar velocidad, las mediciones LUFS y la separación por canales de fuentes multicanal quedan pendientes.

## Límites operativos

| Concepto | Límite |
| --- | --- |
| Archivo en el importador | 1 GiB, sujeto a cuota y memoria del navegador |
| Audio por recurso | 1 a 8 canales, de 8 a 96 kHz y hasta 192 MiB de PCM de 32 bits |
| Caché por sesión | 192 MiB y 64 entradas con descarte de las menos usadas |
| Fuentes de una mezcla | 320 MiB de PCM entre los recursos referenciados que intervienen |
| Salida estéreo sin comprimir | 192 MiB, unos 524 s a 48 kHz |
| Alternativa `decodeAudioData` | Archivo completo de hasta 64 MiB y desfase inicial inferior a 50 ms |

La decodificación se realiza en bloques, pero el PCM de cada recurso admitido se conserva completo para programar recortes, solapamientos y desplazamientos. Estos límites individuales no garantizan que la memoria total sea suficiente. Si faltan recursos, convierte las fuentes a tramos más cortos o reduce el rango de salida. Al cancelar, se desconectan las fuentes y se detiene la lectura en curso. El navegador puede terminar una llamada de render sin conexión ya iniciada antes de liberar su memoria.

## Validación reproducible

Desde la raíz del repositorio, ejecuta las pruebas de unidades con `npm run test`. El archivo `tests/unit/audio.test.ts` cubre selección temporal, silencios, Solo, fundidos, detección por canal, límites y cancelación. La prueba independiente necesita FFmpeg nativo con libvpx, libopus, libx264, libmp3lame y libvorbis en el PATH para fabricar las entradas. La aplicación publicada funciona sin este ejecutable.

```sh
npx playwright install chromium
node scripts/test-audio.mjs
```

Para usar un Chromium existente, define `CHROMIUM_PATH`. El script crea señales locales temporales de tres segundos, abre un servidor de prueba en la interfaz de bucle local y elimina los archivos al terminar.

En la prueba con Chromium 143.0.7499.0 y FFmpeg 7.1.6 se decodificaron WAV, MP3, FLAC, M4A, AAC, OGG Vorbis, MP4 AVC/AAC, MKV VP8/Opus, WebM VP8/Opus y WebM VP8 sin audio. También se generaron miniaturas de PNG, JPEG, GIF y WebP. La imagen GIF se trató como fotograma fijo. Se rechazaron el contenedor dañado y un SVG con extensión PNG. Los códecs disponibles dependen de la compilación del navegador, por lo que el ensayo permite informar de un rechazo explícito de AAC o MP4 en otros equipos.

| Prueba | Objetivo | Resultado observado |
| --- | --- | --- |
| Ganancia combinada | 0,1 ± 0,003 | 0,09998 |
| Panorámica derecha | 0 y 0,2 ± 0,003 | ≈ 0 y 0,19995 |
| Fundidos a mitad del tramo | 0,05 ± 0,003 | 0,04991 |
| Rampa en cuatro intervalos | 0,05 / 0,10 / 0,15 / 0,20 ± 0,003 | 0,04991 / 0,09988 / 0,14985 / 0,19982 |
| Cruce de dos señales en fase | 0,1 ± 0,003 | 0,09998 |
| Techo del Master | 0,98 ± 0,003 | 0,98000 |
| Pista en Solo silenciada | 0 ± 0,003 | 0 |
| Velocidad 2× | 882 ± 2 ciclos/s | 882 ciclos/s |
| Pico del tono Opus | 0,5 ± 0,05 | 0,52094 |

## Referencias técnicas

- Mediabunny, [lectura y pistas](https://mediabunny.dev/guide/reading-media-files) y [salidas de decodificación](https://mediabunny.dev/guide/media-sinks).
- MDN, [OfflineAudioContext](https://developer.mozilla.org/en-US/docs/Web/API/OfflineAudioContext), [inicio de fuente](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/start) y [velocidad de reproducción](https://developer.mozilla.org/en-US/docs/Web/API/AudioBufferSourceNode/playbackRate).
- MDN, [análisis de la señal](https://developer.mozilla.org/en-US/docs/Web/API/AnalyserNode/getFloatTimeDomainData), [compresor](https://developer.mozilla.org/en-US/docs/Web/API/DynamicsCompressorNode) y [decodificación nativa](https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/decodeAudioData).

## Sincronización audiovisual medida

`tests/e2e/audio.spec.ts` verifica en la aplicación estática la importación de un WAV de tres segundos, la forma de onda, la normalización, la detección de un silencio sin duplicarlo, Solo, silencio de pista, limitador, medidor, guardado y recarga. Después de descargar la mezcla, lee la cabecera y las muestras PCM de ambos canales. Comprueba 440 Hz durante el primer segundo, silencio durante el segundo siguiente y 720 Hz durante el último segundo. El objetivo de pico en las partes audibles es `0,99 × 10^(-3/20)`. La prueba pasó en Chromium 143.

La prueba independiente `scripts/test-sync.mjs` genera fuentes sintéticas de 320 × 180 con destellos blancos y tonos simultáneos de 960 Hz. Las entradas de cadencia fija contienen 135 cuadros en 4,5 s a 30 fps. La variante VFR conserva 90 cuadros al omitir uno de cada tres sin cambiar sus marcas de presentación. La secuencia a 30 fps inserta el clip en el fotograma 6, usa el fotograma 9 como entrada, aplica velocidad 1,25× y fija la duración del clip en 90 fotogramas. Una señal antes y otra después del recorte deben desaparecer.

La salida esperada es de 80 cuadros a 25 fps. El script carga el motor en Chromium y descarga el resultado. FFprobe inspecciona las pistas y sus tiempos. FFmpeg decodifica la luminancia de cada cuadro y el audio mono a 48 kHz. Se toma el primer cuadro con valor de gris superior a 180, y la primera muestra de cada pulso con amplitud absoluta mínima de 0,12. El desfase se define como el inicio del sonido menos el instante de aparición del destello. Las tolerancias admitidas son de 41 ms para la imagen y el desfase entre pistas, 30 ms para el inicio de los tonos y 50 ms para la duración del contenedor.

| Entrada y salida | Duración medida | Render de prueba | Desfase en los cuatro eventos |
| --- | --- | --- | --- |
| WebM VP8 y Opus, entrada a 30 fps | 3,22 s | 152 ms | −0,354 ms |
| WebM VP8 y Opus, entrada VFR | 3,22 s | 160 ms | −0,354 ms |
| MP4 H.264 y AAC, entrada a 30 fps | 3,20 s | 574 ms | +0,042 ms |

Los tres archivos presentaron los cuatro destellos a 600, 1400, 2200 y 3000 ms. Se detectaron cuatro pulsos de sonido en cada caso. La duración visual es de 3,20 s y el contenedor WebM incluye una pequeña cola de audio. Estas mediciones de Chromium 143.0.7499.0 y FFmpeg 7.1.6 describen una ejecución sobre señales sencillas. Las cifras de render excluyen la preparación de archivos y su análisis posterior. El desfase acústico de altavoces y pantallas queda fuera de la prueba.

Desde el repositorio, con las dependencias instaladas, ejecuta los siguientes comandos. El primero prepara los recursos locales del motor. El segundo usa FFmpeg y FFprobe nativos además del navegador.

```sh
npm run prepare:assets
node scripts/test-sync.mjs --mp4
```

Omite `--mp4` para comprobar únicamente WebM. Define `SYNC_DIR` con una carpeta de trabajo vacía para conservar las entradas y los videos descargados. El script reemplaza archivos de prueba con los mismos nombres en esa carpeta.
