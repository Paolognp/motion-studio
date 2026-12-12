# Navegadores y funcionamiento degradado

**Punto de partida recomendado** · usa un navegador de escritorio reciente basado en Chromium, HTTPS o localhost y almacenamiento persistente disponible. Abre la demo, importa unos segundos de tu cámara y comprueba una exportación corta en el equipo de destino. Los resultados registrados se obtuvieron con Playwright en Linux sin interfaz gráfica. La compatibilidad depende también de cada archivo y perfil de codificación.

| Motor o aplicación | Pruebas realizadas | Resultado y alcance |
|---|---|---|
| Chromium 143.0.7499.0 | 12 recorridos sobre la aplicación compilada, además de las pruebas de render, audio y formatos | Pasaron. Se comprobó el MP4 con H.264 nativo y AAC mediante FFmpeg.wasm. |
| Firefox 146.0.1 de Playwright | Inicio, demo, guardado, recarga, avance del monitor, WebM de 1 s y WAV | Se recuperaron nueve clips y se decodificó el WebM con 30 cuadros y audio. La salida de sonido permaneció suspendida en esta sesión. El aviso y la reproducción silenciosa funcionaron. |
| WebKit 26.0 de Playwright | Mismo recorrido corto | Tras ajustar persistencia y tiempos de Opus se recuperaron los clips y se verificaron los dos archivos. El límite por archivo en el guardado alternativo es 64 MiB. |
| Google Chrome y Microsoft Edge de distribución comercial | Se intentó iniciar ambos ejecutables | El entorno restringió la creación de sockets y no se pudo completar el arranque. Falta verificación directa en sus distribuciones. |
| Safari, iOS, Android, otros sistemas y GPU físicas | Sin ejecución directa | Pendientes. WebKit en Linux no permite certificar Safari. |

En la [evidencia de compatibilidad](evidence/compat.json) se registran las API detectadas, los códecs y las duraciones. Para repetir desde el proyecto compilado, instala los motores con `npx playwright install --with-deps chromium firefox webkit` y usa `node scripts/compat.mjs`. Necesita FFmpeg y FFprobe en PATH. También admite nombres de motor y rutas explícitas mediante CHROMIUM_PATH, FIREFOX_PATH, WEBKIT_PATH, CHROME_PATH y EDGE_PATH. Inspecciona cada resultado JSON, incluidos avisos y errores.

## Requisitos por operación

- **Guardar** requiere IndexedDB. El modo privado o la eliminación de datos del sitio pueden borrar las copias. Guarda un archivo completo antes de cambiar de navegador.
- **Editar** combina Canvas 2D, Web Audio y decodificación de fuentes. El monitor de origen usa el elemento multimedia del navegador y puede admitir un conjunto distinto del lector del editor. Si falla una pista, prueba una conversión corta con Media Tools.
- **Exportar** requiere una ruta compatible con las dimensiones, bitrate, audio y códecs seleccionados. Se prueban los parámetros en ejecución. Consulta [WebCodecs](WEBCODECS.md). La ausencia de un codificador nativo no implica que cualquier sustituto esté disponible.
- **Media Tools** requiere WebAssembly, workers y el núcleo descargado desde el propio sitio. El núcleo de un hilo evita la dependencia de SharedArrayBuffer. El WebM de esta herramienta usa Vorbis. La entrega principal usa Opus.
- **Sin conexión** requiere el trabajador de servicio instalado y la caché disponible. FFmpeg se guarda bajo demanda después del primer uso. Verifica una conversión antes de desconectar la red.
- **Aceleración y archivos** · la detección de WebGL, OffscreenCanvas u OPFS en el panel de capacidades no implica que se utilicen como motor principal. Este diseño mantiene la composición en Canvas 2D y la persistencia en IndexedDB.

## Referencias técnicas

- [WebCodecs](https://developer.mozilla.org/en-US/docs/Web/API/WebCodecs_API) y [Web Audio](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API).
- [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) y [Service Worker](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API).
- [Mediabunny](https://mediabunny.dev/guide/introduction) y [FFmpeg.wasm](https://ffmpegwasm.netlify.app/docs/faq/).
