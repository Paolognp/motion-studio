# Color y análisis

El espacio **Color** trabaja con el resultado visible del monitor. Primero selecciona un clip. Añade controles a la pila, reordénalos y comprueba el cambio en los gráficos. Si el cabezal está fuera del clip verás la composición de ese instante. Para comparar dos correcciones desactiva una de ellas con su casilla.

## Flujo SDR

La aplicación usa Canvas 2D convencional y lee RGBA de 8 bits en sRGB por defecto. El navegador interviene en la conversión de las fuentes. El ámbito de trabajo es SDR. La exposición es un multiplicador de señal codificada, la temperatura es un equilibrio rojo–azul y el matiz corrige verde–magenta. No equivalen a mediciones lineales de luz o temperatura en kelvin. Para las zonas tonales se calcula una luma aproximada `Y′ = 0,2126 R′ + 0,7152 G′ + 0,0722 B′`.

- Luces y sombras aplican curvas cuadráticas complementarias sobre Y′ normalizada.
- Blancos y negros concentran la corrección en los extremos con una potencia de quinto grado.
- Gamma aplica la potencia inversa a cada canal normalizado.

La representación previa y final comparten la misma función de composición. Los pasos de cuantización, conversión de espacio de color, submuestreo y compresión del códec pueden cambiar el resultado. Para comprobaciones visuales usa la calidad completa y reproduce el archivo terminado por separado.

## Instrumentos reales

[Scopes.tsx](../src/ui/Scopes.tsx) reduce la imagen ya compuesta a 192 × 108 y lee los píxeles mediante [getImageData](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/getImageData). Actualiza el instrumento cada 220 ms mientras está montado. La muestra incluye fondo, textos y capas visibles. Las herramientas de interfaz y guías se superponen fuera del Canvas.

| Instrumento | Lectura |
| --- | --- |
| Histograma RGB | Cuenta los 256 niveles de cada canal y normaliza `log(1 + frecuencia)`. Izquierda corresponde al negro. |
| Forma de onda | Conserva la posición horizontal y grafica Y′. Las altas luces quedan arriba. |
| RGB Parade | Presenta tres ondas de los canales rojo, verde y azul. |
| Vectorscopio | Proyecta diferencias B′ − Y′ y R′ − Y′ sobre dos ejes, con el gris cerca del centro. |

Son instrumentos de orientación con muestreo reducido. Los píxeles extremos podrían perderse. La certificación de niveles de emisión, los tonos HDR, el procesamiento de alta profundidad, gestión ICC explícita, LUT 3D, ruedas primarias y curvas RGB editables permanecen fuera de esta versión.

### Observación de laboratorio

La prueba de aceptación usa patrones YUV de FFmpeg con la matriz SMPTE 170M declarada. Con el patrón verde sin etiquetar se llegó a leer RGB (0, 215, 1). Al declarar la matriz de generación, la lectura del cuadro 74 en la salida WebM fue (0, 254, 2). Es una comprobación concreta de las consecuencias del etiquetado de origen. Para evaluar material de cámara conviene comparar una carta de color y verificar los metadatos de entrada y salida. No se certifica precisión colorimétrica.
