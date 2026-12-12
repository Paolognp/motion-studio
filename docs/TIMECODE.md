# Base de tiempo y código de tiempo

Cada secuencia utiliza un número entero de fotogramas por segundo, denominado `fps`. Los clips tienen inicio y duración en cuadros enteros y alinean sus cortes a esa rejilla. La dirección del tiempo es creciente. Los códigos tienen formato `HH:MM:SS:FF`. No hay compensación *drop-frame*, códigos SMPTE de origen ni tasas racionales de secuencia 24000/1001 o 30000/1001 en esta versión.

| Dato | Unidad | Cálculo |
| --- | --- | --- |
| Inicio | cuadro de secuencia | `c.start` |
| Final exclusivo | cuadro de secuencia | `c.start + c.duration` |
| Tiempo local | cuadros desde el inicio | `frame - c.start` |
| Entrada | cuadros de secuencia a velocidad normal | `c.offset`, admite fracciones |
| Tiempo de fuente | segundos | `(c.offset + local × c.speed) / fps` |
| Duración efectiva | segundos | `c.duration / fps` |
| Capacidad de fuente | cuadros equivalentes | `asset.duration × fps` |
| Duración de secuencia | cuadros | máximo entre `minimum` y extremos de clips |

Un clip es visible si su inicio es menor o igual al cuadro solicitado y su final es mayor. El último cuadro mostrado de un clip de 30 cuadros que comienza en 0 es el cuadro 29. A 30 fps corresponde a `00:00:00:29`. El cuadro 30, `00:00:01:00`, ya pertenece al siguiente segundo.

## Ejemplo de velocidad

Un archivo de 10 s a velocidad 2× ocupa 150 cuadros a 30 fps. Cortar después de 60 cuadros efectivos deja la segunda parte con entrada en 120 cuadros de origen, equivalentes a 4 s reales. Un recorte izquierdo adicional de 15 cuadros hace avanzar la entrada otro segundo. La variación de velocidad redondea la duración al cuadro más próximo, con un mínimo de un cuadro. El último instante muestreado debe estar dentro de la fuente.

## Conversión a otras frecuencias

Una fuente con frecuencia distinta se consulta por su tiempo en segundos. El número de cuadro del proyecto no se pasa directamente como índice del archivo. Un render a otra tasa vuelve a calcular el tiempo de cada muestra desde su índice, sin sumar repetidamente un intervalo decimal. En cambios de tasa pueden repetirse u omitirse cuadros. La selección depende de las marcas temporales de la fuente y de la capacidad del decodificador. El modelo no genera imágenes intermedias mediante flujo óptico.

La regla y el código del cabezal son instrumentos de edición. La reproducción interactiva puede omitir actualizaciones si el dispositivo no alcanza la tasa objetivo. Para validar un corte usa el avance de un cuadro y el archivo renderizado.
