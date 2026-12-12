# Historial de cambios

## 1.0.0

Primera distribución de Motion Studio para navegadores de escritorio y GitHub Pages.

### Edición y composición

- Biblioteca de medios locales, monitor de origen, puntos de entrada y salida, miniaturas y picos de audio calculados a partir de la señal.
- Proyectos con varias secuencias y edición multipista por cuadros. Incluye corte, recorte, reordenamiento, ripple, roll, slip, slide, agrupación y marcadores.
- Compositor compartido para previsualización y exportación con títulos, formas, máscaras básicas, claves interpoladas, transiciones, efectos y ajustes de color SDR.
- Mezcla por clip, pista y canal principal, filtros, panorama, fundidos, automatización y medidores. Importación y exportación de subtítulos SRT y VTT.

### Entrega y recuperación

- Renderizado por tiempos de composición con WebCodecs y Mediabunny. Cola de exportación con cancelación, reintento y descarga. Salidas WebM, MP4, GIF, WAV y MP3 según las capacidades disponibles.
- FFmpeg.wasm de un hilo para herramientas multimedia, generación de proxies y conversiones compatibles.
- Guardado automático, versiones manuales, historial y recuperación en IndexedDB. Formato abierto `.motionstudio` con modalidad ligera y completa, verificación de bloques SHA-256 y revinculación.
- Aplicación instalable, recursos locales, interfaz bilingüe y flujo de despliegue mediante GitHub Actions.

### Verificación y límites

La entrega superó 60 pruebas de Vitest y 12 recorridos de Playwright en Chromium 143. Se verificó la aplicación compilada bajo `/motion-studio/`. Firefox y WebKit recibieron comprobaciones básicas. Las [evidencias](docs/TESTING.md) y [mediciones](docs/PERFORMANCE.md) detallan archivos, formatos y entorno.

La secuencia usa fps enteros y el procesamiento de audio y salida está limitado por la memoria. Siguen pendientes la edición multicámara, curvas continuas de velocidad, preservación de tono, HDR, transcripción automática y el flujo avanzado de proyectos largos. Consulta la [hoja de ruta](docs/ROADMAP.md).
