# Detección local de cambios de escena

1. Selecciona un clip de video en una pista desbloqueada. Abre **Inspector → Tiempo → Detección de escenas**.
2. Empieza con el umbral RGB del 24 %. El 12 % aumenta la sensibilidad y el 40 % exige una diferencia más grande.
3. Pulsa **Detectar y marcar**. El contador indica cuántos cuadros de la secuencia se han analizado. Puedes cancelar durante la lectura sin insertar resultados parciales.
4. Revisa las banderas de la regla. Abre un marcador para ver la diferencia medida. Puedes moverlo, eliminarlo, exportar la lista o deshacer toda la operación. Un segundo análisis conserva los marcadores existentes y evita duplicados en el mismo cuadro.

## Método

El [analizador](../src/core/scenes.ts) decodifica el archivo original mediante [CanvasSink de Mediabunny](https://mediabunny.dev/guide/media-sinks). La marca de tiempo corresponde al primer PTS de video más `(offset + cuadroLocal × velocidad) / FPS`. Se añaden 0,501 ms de tolerancia, igual que en el monitor, por la cuantización de las marcas de tiempo de algunos contenedores. La comparación se hace antes de los efectos, títulos, transformaciones y transiciones.

Cada muestra se reduce a 64 × 36. El motor suma las diferencias absolutas por canal entre dos muestras consecutivas y divide por `64 × 36 × 3 × 255`. Al alcanzar el umbral, coloca una bandera en el cuadro de secuencia de la muestra nueva. Exige aproximadamente 0,2 s entre detecciones. Solo conserva los dos cuadros reducidos necesarios para comparar, además de los búferes del decodificador y la lista de candidatos.

## Alcance

Es una heurística de imagen. Un destello, una panorámica rápida o una obstrucción pueden producir falsos positivos. Dos planos de color parecido, un corte muy breve o un fundido lento pueden pasar inadvertidos. El porcentaje mide una diferencia RGB y carece de significado probabilístico. Los marcadores pertenecen a la secuencia y permanecen en su posición si después mueves el clip.

El intervalo permitido por análisis va de 2 a 18 000 cuadros de secuencia, con hasta 500 cambios. Divide un clip extenso en partes o eleva el umbral si hay demasiadas detecciones. La disponibilidad depende de la decodificación local. Cambiar de selección, desmontar el inspector o modificar el intervalo en curso cancela el análisis.

## Verificación reproducible

Con FFmpeg en el entorno de desarrollo y Playwright Chromium instalado, ejecuta `node tests/rendering/scenes.mjs`. Para un navegador del sistema usa la variable `CHROMIUM_PATH`. El script crea un video WebM de tres segundos a 25 FPS con secciones roja, azul y blanca. Comprueba los cuadros 30 y 60 a 30 FPS, la repetición sin duplicados y la acción Deshacer. Un segundo caso comienza en el cuadro 7 de la secuencia con desplazamiento de origen de 12 cuadros y velocidad 2×. Los cambios esperados están en 16 y 31. También cancela una ejecución después de recibir la primera muestra.

Las pruebas unitarias en `tests/unit/scenes.test.ts` comprueban la métrica, el origen temporal, los límites y la cancelación previa.
