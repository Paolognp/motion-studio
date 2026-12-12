# Verificación de Motion Studio 1.0.0

## Condiciones de prueba

Se usó Linux, Node 24.24.0, npm 11.21.3, Chromium 143.0.7499.0 sin interfaz gráfica, Playwright 1.58.2 y FFmpeg/FFprobe nativos 7.1.6. El navegador procesó los archivos y generó las descargas. Las utilidades nativas crearon señales originales y verificaron los resultados fuera de la aplicación. Para repetir la batería, instala FFmpeg con libvpx, libopus, libx264, AAC y los filtros de lavfi. Las pruebas escriben en directorios temporales y en tests/generated. El sitio estático funciona sin instalar estos programas.

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install --with-deps chromium
npm run e2e
node tests/rendering/canvas.mjs
node tests/rendering/scenes.mjs
node scripts/test-audio.mjs
node scripts/test-sync.mjs --mp4
node scripts/test-ffmpeg.mjs
node scripts/benchmark.mjs
node scripts/benchmark.mjs --formats
```

Usa CHROMIUM_PATH si quieres fijar un ejecutable. Cierra otros servidores que estén usando el puerto 4231. Los recorridos de interfaz se ejecutan sobre dist en la ruta /motion-studio/. Los ensayos de módulos usan Vite local. Algunas rutas requieren códecs concretos como H.264. Para comparar navegadores consulta [el registro de compatibilidad](BROWSER_COMPATIBILITY.md).

## Alcance de la ejecución limpia

| Comprobación | Resultado observado | Evidencia |
|---|---|---|
| npm ci, TypeScript estricto, ESLint, Vite | Completados en un directorio sin dependencias instaladas. npm informó de la obsolescencia de ESLint 9 | [Extracto de ejecución](evidence/checks.txt) |
| Vitest | 60 pruebas en 11 archivos | [Unidad](../tests/unit) e [integración](../tests/integration) |
| Playwright | 12 recorridos aprobados, un trabajador, sin reintentos | [Casos](../tests/e2e) |
| Canvas y detección de escenas | Comprobación de muestras de color, claves, transición y posición. Detección, ajuste temporal y cancelación | [Dibujo](../tests/rendering/canvas.mjs) y [escenas](../tests/rendering/scenes.mjs) |
| Audio | Importación, picos de señal, mezcla, automatización, limitador, silencio y errores de lectura | [Registro](evidence/audio.txt) |
| FFmpeg.wasm | 21 resultados más cancelación y rechazo de entrada corrupta | [Registro](evidence/ffmpeg-smoke.txt) |
| Exportación y rendimiento | Seis combinaciones de formatos en un proyecto corto y tres renders de 10, 30 y 60 s | [Cierre](evidence/benchmark-release.json) y [método](PERFORMANCE.md) |
| ZIP estático extraído | Carga en localhost bajo /motion-studio/, demo guardada, MP4 descargado y decodificado, copia completa importada con seis clips | [Video de la demo](evidence/umbral.mp4) y [FFprobe](evidence/umbral.json) |

El flujo de GitHub Actions se preparó para la rama main. Las pruebas se ejecutaron localmente. No se hizo una publicación en una cuenta. Instalar la PWA en dispositivos físicos, medir RAM total y provocar una falta real de memoria requieren pruebas separadas.

## Recorrido de los 29 pasos

[accept.spec.ts](../tests/e2e/accept.spec.ts) crea desde la interfaz un proyecto 1280 × 720 a 30 fps. Importa dos videos de distintas cadencias, una imagen y una señal de audio conocida. Divide, recorta, reordena y solapa los videos. Añade otra pista con una imagen desplazada y animada con dos claves. Superpone un título de 1,5 s y mezcla audio al 50 %. Reproduce, guarda, recarga, descarga el resultado, verifica el contenido y vuelve a importar la copia completa para cambiar un texto. La guía [USER_GUIDE.md](USER_GUIDE.md) describe cómo repetir el ejercicio. El [proyecto](evidence/acceptance.motionstudio) y el [video](evidence/acceptance.webm) se pueden abrir por separado.

![Montaje de las señales de control reabierto desde el archivo completo](img/control.png)

### Criterios medidos

- El resultado WebM ofrece 99 fotogramas VP8, 30/1 fps, 1280 × 720, audio Opus y 184 330 bytes. La duración nominal es 3,300 s. El contenedor mide 3,320 s con el relleno de audio. La diferencia es inferior a un cuadro de 30 fps.
- Se decodificó el archivo entero con FFmpeg y se midió RGB a 320 × 180 en (270, 156). En el cuadro 2 predominó rojo (253, 1, 13). En el 22 se mezclaron rojo y verde (132, 118, 10). El paso de verde a azul ocurrió entre 74 (0, 254, 2) y 75 (0, 1, 247).
- Se contaron 352 y 0 píxeles blancos en los cuadros 5 y 53. El cuadrado amarillo pasó de 1296 píxeles en el cuadro 0 a 3844 en el 16 y a cero en el 97. La prueba comprueba también su posición.
- El pico del primer segundo de audio fue 0,14262. El pulso sobre el cambio del cuadro 75 apareció a 2,5000417 s. La tolerancia era un cuadro. [Datos](evidence/validation.json).
- Una prueba independiente de la cola cancela, reintenta y abre otra descarga en una página sin el editor. Se exige que el elemento de video avance hasta el final. En las pruebas de entrega se valida también el rechazo de rangos inválidos.

## Sincronía y fallos

La prueba [test-sync.mjs](../scripts/test-sync.mjs) utiliza cuatro pares de destello y sonido. Introduce un desfase de montaje conocido, recorta y aplica velocidad 1,25×. La salida es de 80 cuadros a 25 fps. Los destellos corresponden a 600, 1400, 2200 y 3000 ms. Se midieron −0,354 ms en los dos WebM de fuente constante y variable, y +0,042 ms en MP4, dentro de 41 ms. Son señales sintéticas concretas. No constituyen una garantía de sincronía para otras fuentes o para reproducción interactiva. Se incluyen [mediciones](evidence/sync.json), [ejemplo VFR](evidence/out-variable.webm) y [ejemplo MP4](evidence/out-constant.mp4).

Los casos de error cubren restricciones del modelo, archivos corruptos, falta de medios, revinculación, borrado y recuperación, intervalos inválidos, cancelación y presupuestos preventivos de recursos. El historial de sesión y la restauración persistente se comprueban por separado.

## Inspección externa

```sh
ffprobe -v error -count_frames -show_entries stream=codec_name,width,height,nb_read_frames,r_frame_rate:format=duration,size -of json docs/evidence/acceptance.webm
ffmpeg -v error -xerror -i docs/evidence/acceptance.webm -f null -
ffmpeg -v error -xerror -i docs/evidence/umbral.mp4 -f null -
(cd docs/evidence && sha256sum -c SHA256SUMS)
```

Las huellas son de los archivos incluidos. Revisiones de códecs, fechas, multiplexores y antialiasing pueden modificar los bytes. Para comparar nuevas ejecuciones usa los umbrales medidos y conserva los resultados originales.
