# Rendimiento y archivos de prueba

## Entorno y método

Se ejecutó [el banco de pruebas reproducible](../scripts/benchmark.mjs) en Linux con Chromium 143.0.7499.0 sin interfaz gráfica, Playwright 1.58.2, Node.js 24.24.0 y FFmpeg del sistema 7.1.6. Chromium ejecutó los módulos de la aplicación servidos por Vite en la interfaz de red local. FFmpeg nativo generó las fuentes y verificó las descargas fuera del navegador. No participa en el render de la aplicación.

Cada secuencia tiene cuatro pistas y 13 clips. El video original sintético contiene un cuadrado en movimiento sobre un fondo uniforme y un tono de 440 Hz. Se reutiliza con diez puntos de entrada consecutivos. El montaje incorpora una transición de barrido, un título animado mediante dos claves de posición, una forma circular y una segunda señal de 880 Hz con ganancia de 0,3 y entrada gradual. Esta escena de baja complejidad se comprime con facilidad.

Cada fila documenta una ejecución, con la carga compartida del entorno de pruebas. Los tiempos de importación comprenden metadatos, miniatura, decodificación de audio y picos. El tiempo de render incluye la mezcla, la reconstrucción de imágenes, los códecs, el contenedor y la validación interna. Excluye la generación de insumos, el inicio de Chromium, el guardado en disco y la decodificación externa.

## Medición de cierre · WebM con VP8 y Opus, 30 fps

Se repitió la batería después de ajustar la entrega de muestras al codificador de audio. [Registro de cierre](evidence/benchmark-release.json). Las dos rondas se ejecutaron con distinta carga externa. La variación de tiempo entre rondas no se puede atribuir a una sola modificación.

| Tamaño | Rango | Cuadros | Importación | Render | Archivo | Máximo JS observado |
|---|---:|---:|---:|---:|---:|---:|
| 1280 × 720 | 10 s | 300 | 129 ms | 3,907 s | 618 692 B | 24 MiB |
| 1280 × 720 | 30 s | 900 | 378 ms | 6,980 s | 1 744 921 B | 62 MiB |
| 1920 × 1080 | 60 s | 1800 | 512 ms | 37,112 s | 4 583 272 B | 79 MiB |

La segunda ronda verificó también VP8/Opus (220 ms), VP9/Opus (422 ms), H.264/AAC (642 ms), PCM (97 ms), MP3 (364 ms) y GIF (593 ms) en las secuencias cortas descritas abajo. La [prueba de sincronía](evidence/sync.json) evaluó por separado cuatro pares de destello y pulso. Los errores absolutos de esos eventos fueron menores de 0,36 ms, dentro de una tolerancia de 41 ms a 25 fps.

## Primera ronda · WebM con VP8 y Opus a 30 fps

| Tamaño | Rango | Cuadros | Importación | Render | Archivo | Máximo JS observado |
|---|---:|---:|---:|---:|---:|---:|
| 1280 × 720 | 10 s | 300 | 137 ms | 2,293 s | 618 692 B | 30 MiB |
| 1280 × 720 | 30 s | 900 | 462 ms | 7,042 s | 1 745 283 B | 52 MiB |
| 1920 × 1080 | 60 s | 1800 | 646 ms | 35,840 s | 4 583 265 B | 77 MiB |

Las duraciones de contenedor medidas fueron 10,02, 30,02 y 60,02 segundos. El conteo de video coincidió con el esperado. El borde derecho del cuadrado se localizó en la línea 50 de cada uno de los primeros 30 fotogramas de la fuente y su salida. La mayor diferencia fue de 0 píxeles en las tres pruebas, con tolerancia de 2 píxeles.

La última columna corresponde al mayor valor de `performance.memory.usedJSHeapSize` observado en los avisos de progreso. Excluye partes importantes de memoria nativa, procesos auxiliares, texturas GPU, buffers de códecs y otros recursos. Es una [estimación específica del navegador](https://developer.mozilla.org/en-US/docs/Web/API/Performance/memory). No representa el consumo máximo de la aplicación. Las escenas con ruido, varias cámaras, máscaras, efectos por píxel o fuentes largas pueden requerir mucho más tiempo y memoria.

## Primera ronda · Pruebas de formatos

Se procesó además una secuencia de dos segundos a 320 × 180. Las salidas de audio se obtuvieron de la misma composición.

| Formato | Codificación medida | Cuadros | Tiempo de proceso | Duración | Archivo |
|---|---|---:|---:|---:|---:|
| [WebM de muestra](evidence/benchmark-vp8-opus.webm) | VP8 y Opus, 30 fps | 60 | 451 ms | 2,02 s | 69 923 B |
| WebM | VP9 y Opus, 25 fps | 50 | 305 ms | 2,02 s | 64 524 B |
| [MP4 de muestra](evidence/benchmark-h264-aac.mp4) | H.264 y AAC, 30 fps | 60 | 896 ms | 2,00 s | 62 872 B |
| WAV | PCM de 16 bits | — | 23 ms | 2,00 s | 384 044 B |
| MP3 | MP3 | — | 469 ms | 2,04 s | 41 325 B |
| GIF | Paleta, 12 fps | 24 | 614 ms | 2,01 s | 65 573 B |

Cada archivo pasó la inspección de pistas y duración con FFprobe y la decodificación externa completa con FFmpeg y `-xerror`. El umbral de duración fue de 120 ms para admitir relleno de audio y cuantización. Los archivos con sonido se analizaron después de convertir a mono a 48 kHz. Sobre una ventana de 250 ms desde 0,5 s, se exigió una amplitud de 440 Hz superior a 0,075 y una relación de amplitudes 880/440 Hz entre 0,22 y 0,38. En la salida WebM se midieron 0,1766 y 0,0531 respectivamente. Esto comprueba la coexistencia y el nivel relativo de ambas señales. La sincronización entre eventos visuales y auditivos necesita una prueba específica con señales impulsivas.

El [registro JSON](evidence/benchmarks.json) contiene los nueve resultados, marcas SHA-256 y mediciones sin redondear cuando están disponibles. Los hashes identifican los archivos de esta ejecución. Pueden variar al regenerarlos por cambios en los códecs, marcas del contenedor y la plataforma.

## Repetir las mediciones

Instale FFmpeg y FFprobe con los filtros de lavfi y codificadores libvpx y libopus para las pruebas locales. Los usuarios de la aplicación web no necesitan estos programas. Ejecute en la raíz del código fuente.

```sh
npm ci
npm run prepare:assets
npx playwright install chromium
node scripts/benchmark.mjs
node scripts/benchmark.mjs --formats
```

La variable opcional `CHROMIUM_PATH` selecciona otro ejecutable. Para conservar los resultados, establezca `BENCH_DIR` a una carpeta de pruebas vacía. El script regenera los nombres reservados `source.webm`, `sine.wav` y `motion-*` dentro de ella. Sin esa opción se usa un directorio temporal.

## Límites para dimensionar proyectos

El render usa un solo trabajo activo y conserva los archivos completados en memoria hasta retirar el resultado o salir del proyecto. El presupuesto de PCM de la mezcla, los límites de video estimado y los formatos se detallan en [EXPORT.md](EXPORT.md). Para pruebas más exigentes conviene medir memoria total del proceso por sistema operativo, repetir cada caso con tomas reales y evaluar por separado sesiones largas, 4K y dispositivos móviles. Ninguno de los resultados garantiza rendimiento en otro equipo.
