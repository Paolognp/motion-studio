# Renderizado determinista

El motor de [exportación](../src/core/export.ts) acepta un proyecto, una secuencia, un mapa de archivos originales, ajustes, una señal de cancelación y un observador de progreso. No necesita React, un monitor visible ni una sesión de reproducción activa. El navegador debe ofrecer Canvas 2D, la fuente usada por los títulos y los códecs requeridos por el trabajo.

## Reloj de composición

El rango de exportación incluye el fotograma inicial y excluye el final. Sea `F` la frecuencia de la secuencia, `R` la de salida y `[a,b)` el rango seleccionado. El cálculo parte siempre del índice entero de salida.

| Magnitud | Regla |
|---|---|
| Duración nominal, en segundos | `(b - a) / F` |
| Fotogramas de video | `ceil((b - a) * R / F)` |
| Tiempo de composición del fotograma i | `a + i * F / R` en fotogramas de la secuencia |
| Marca temporal en el archivo | `i / R` segundos desde cero |
| Tiempo en el original | `(offset + (a + i * F / R - start) * speed) / F` segundos más el origen PTS |
| Muestras de audio por canal | `round((b - a) * sampleRate / F)` |

Una salida de 25 fps para el rango [31, 241) de una secuencia a 30 fps produce 175 fotogramas. El último evalúa la posición 239,8. Si la duración no contiene un número entero de periodos de salida, el último periodo puede prolongar el video menos de un fotograma. El audio puede incluir el relleno propio del códec. Los tiempos se recalculan por índice para evitar acumular errores de suma.

## Reconstrucción por fotograma

```mermaid
flowchart TD
    A["Proyecto y rango"] --> B["Validar referencias y códecs"]
    B --> C["Mezclar audio sin conexión"]
    B --> D["Calcular índice de salida"]
    D --> E["Decodificar capas activas"]
    E --> F["Evaluar efectos, máscaras y texto"]
    F --> G["Componer en Canvas"]
    G --> H["Codificar con PTS explícito"]
    H --> I{"¿Hay otro índice?"}
    I -->|Sí| D
    I -->|No| J["Cerrar el flujo de video"]
    J --> K["Multiplexar"]
    C --> K
    K --> L["Reabrir y validar el archivo"]
```

El render crea un decodificador propio con proxies desactivados. Los recortes, la velocidad y los solapamientos se resuelven por clip. Se comparte la función de [composición](../src/core/composition.ts) con el monitor, usando un lienzo independiente del tamaño de previsualización. Una proporción de salida distinta añade bandas y mantiene la geometría. Se espera la carga de las fuentes antes del primer fotograma.

El decodificador sigue las marcas de presentación de origen y aplica una tolerancia de 0,501 ms. En un WebM a 30 fps, la marca esperada de 66,667 ms puede almacenarse como 67 ms. Una tolerancia demasiado baja repetía un cuadro cada tres pasos en el patrón de prueba. La comparación automatizada de los primeros 30 fotogramas detectó el problema y verificó la corrección. Al cambiar los fps se selecciona la muestra disponible. No se sintetizan fotogramas intermedios.

## Cierre y límites

Cada entrega a la fuente de video espera su promesa. El motor cede el hilo durante el procesamiento, informa las unidades entregadas y libera el lector y las superficies al finalizar o cancelar. Los trabajos de audio fuera de línea y las operaciones del navegador ya enviadas pueden terminar antes de que el sistema recupere toda su memoria.

El archivo completo se acumula en un `BufferTarget`. La revisión de salida valida el contenedor y, según el formato, dimensiones, códecs, canales, frecuencia, duración, número de paquetes y una muestra decodificable. Para GIF se analiza la salida con FFprobe en WebAssembly y se comprueba la cabecera y la decodificación de la imagen en el navegador. La duración indicada para GIF en la cola es la nominal del rango, su temporización se cuantiza en centésimas.

La validación automática en la aplicación es estructural. Las pruebas externas de [rendimiento](PERFORMANCE.md) también decodifican de principio a fin y comparan señales conocidas. Ni la codificación ni el antialiasing garantizan identidad binaria entre dispositivos.

### Marcas de tiempo de audio

La alimentación de los codificadores nativos se divide en grupos de 960 muestras para Opus a 48 kHz y 1024 para AAC, con un último bloque que puede ser menor. Esto evita la repetición de marcas de tiempo observada en WebKit al pasar un AudioBuffer extenso. La revisión de la pista de sonido de MP4 y WebM recorre las cabeceras de paquetes y exige marcas de tiempo estrictamente crecientes. Ante un fallo informa al usuario para probar otra ruta.
