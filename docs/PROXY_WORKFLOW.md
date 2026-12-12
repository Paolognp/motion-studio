# Vista previa con proxies

1. Importe un video que pueda decodificar el editor. Abra **Media Tools → Proxies de video** desde ese proyecto.
2. Elija el original y especifique una altura par menor que la de la fuente. Hay accesos a 360, 480 y 720 px y un campo de 16 a 1080 px. El ancho conserva la proporción, con redondeo a píxeles pares.
3. Pulse **Crear proxy**. FFmpeg.wasm produce un WebM VP8 sin audio. La aplicación comprueba que contiene video, que carece de sonido y que la duración coincide con el original dentro del mayor de dos fotogramas o 250 ms. Una desviación mayor impide adjuntarlo.
4. Cierre la herramienta, elija **Proxy** en el selector de calidad del monitor y reproduzca la secuencia. El audio se sigue mezclando desde los originales. Un recurso sin proxy se muestra desde su original.
5. Vuelva a la herramienta para consultar dimensiones y tamaño, descargar el proxy, regenerarlo o quitarlo. Cambie el monitor a Full, ½ o ¼ para volver a los originales.

## Representación y límites

La clave de un derivado es el identificador del recurso más el sufijo `:proxy`. El registro describe su tamaño y dimensiones. La edición, el punto de entrada y la velocidad pertenecen al clip. El proxy se guarda localmente en IndexedDB asociado al proyecto. Las copias nativas completas incluyen las fuentes y omiten los proxies regenerables. El renderizador de entrega solicita siempre los originales.

La codificación conserva los tiempos de presentación en lo posible y fija un máximo de 12 fotogramas entre cuadros clave para facilitar los saltos. WebM puede cuantizar a milisegundos. En material con rotación, frecuencia variable, pausas o pistas de distinta longitud, compruebe los cortes en Full antes de exportar. El proxy acelera principalmente la decodificación, no todos los filtros ni la mezcla. No sirve para recuperar el archivo fuente ni para habilitar un códec que el editor no puede abrir.

En una prueba aislada de la interfaz compilada bajo `/motion-studio/`, un video de 1280 × 720 a 30 fps y 1 s produjo un proxy VP8 de 640 × 360 a 30 fps y 1,000 s según ffprobe. Se comprobó su descarga y eliminación en esa sesión. La prueba no mide una mejora general de velocidad.
