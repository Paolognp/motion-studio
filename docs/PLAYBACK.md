# Reproducción y monitor de origen

**Origen** se abre al pulsar la miniatura. El elemento multimedia nativo permite desplazarse por el archivo. I y O fijan los extremos en la rejilla de la secuencia. Los botones crean un clip del tramo, un video silenciado o un clip de sonido que hace referencia al mismo original. En algunos contenedores el elemento HTML admite menos formatos que el demultiplexor. Si no se reproduce, convierte una copia con Media Tools.

**Programa** muestra el resultado del montaje. El mezclador establece un reloj de AudioContext con 50 ms de margen de programación. El monitor toma la parte entera del tiempo de ese reloj. Si el navegador deja suspendido el contexto más de 1,4 s, se anuncia la previsualización silenciosa y el tiempo avanza con el reloj monotónico de la pestaña. Un error de decodificación detiene la reproducción o muestra el archivo afectado. La salida final reconstruye el sonido independientemente.

- Al reproducir se combina una petición de dibujo en curso con el estado solicitado más reciente. Cuando una máquina no alcanza la cadencia se saltan vistas intermedias. El presupuesto nominal a 30 fps es de 33,33 ms. La latencia de salida, el refresco de la pantalla y la carga del sistema impiden ofrecer un desfase máximo en tiempo real.
- En pausa las flechas avanzan o retroceden un cuadro. El fotograma de fuente se busca por PTS con tolerancia de 0,501 ms para el redondeo habitual de WebM. La lectura conserva dos muestras contiguas y reinicia el cursor al retroceder o saltar más de un segundo. El recorte y el cambio de velocidad se evalúan antes de consultar la fuente.
- Full, ½ y ¼ cambian ambas dimensiones del lienzo. Proxy usa un lienzo a media escala y derivados donde estén disponibles. El zoom, el control de escucha y las guías son exclusivos del monitor. Los recortes, las máscaras y los parámetros del inspector participan en la entrega.
- El botón de cámara guarda la previsualización al tamaño mostrado por el lienzo. **Nombre del proyecto → Congelar composición** crea una imagen de dos segundos en una pista superior usando la resolución nativa y los originales. Las pistas inferiores siguen avanzando, incluido el sonido.
- Las ediciones pausan el transporte para poder reconstruir las automatizaciones. El monitor de origen y la composición tienen controles distintos. Pausa el reproductor de origen antes de comparar niveles.

La exportación recorre los índices de salida, aunque cada cuadro tarde más de lo que dura en el montaje. Consulta [renderizado](RENDERING.md).
