# Subtítulos y archivos de texto

**Subtítulos → Nuevo subtítulo** inserta un clip de dos segundos en el cabezal. Edita el texto en el inspector y modifica la duración en Tiempo. Arrastra el clip o sus bordes para cambiar el intervalo. Los controles Dividir y Unir conservan los tiempos de composición. Unir admite el siguiente subtítulo de la misma pista. Duplicar usa el comando de la línea de tiempo.

El importador acepta texto UTF-8 SRT y WebVTT de hasta 2 MB y hasta 5000 entradas por archivo. Convierte milisegundos al fotograma más cercano y rechaza intervalos que, al redondearse, queden vacíos. Elimina etiquetas de formato. No interpreta regiones, CSS, sincronización palabra por palabra o identificadores de hablantes. Se crea una pista nueva por archivo. Si coinciden varias voces, ajusta sus posiciones para evitar superposiciones.

Los estilos disponibles son clásico, minimalista, fondo oscuro, contorno, resaltado y vertical. La familia, tamaño, fondo, contorno, alineación y transformación se evalúan en Canvas. Revisa la composición con las áreas seguras y corrige manualmente los saltos de línea. La tipografía instalada en el sistema puede variar entre equipos.

| Resultado | Qué conserva |
|---|---|
| SRT / VTT descargable | Texto y tiempo de todas las entradas de subtítulos de la secuencia, ordenadas por inicio. La apariencia dependerá del reproductor. |
| MP4 / WebM / GIF | Los subtítulos visibles se dibujan como píxeles. Oculta su pista para producir una versión limpia y entrega un archivo de texto por separado. |
| .motionstudio | Texto, intervalos, formato gráfico, claves y orden de pista editables. |

La aplicación no genera transcripciones automáticas ni incluye una pista de subtítulos conmutable dentro del contenedor de video.
