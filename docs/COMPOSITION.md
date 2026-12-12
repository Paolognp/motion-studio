# Composición de imagen

El programa y la entrega llaman a `draw(canvas, sequence, frame, sources)` en [composition.ts](../src/core/composition.ts). El motor acepta el instante en cuadros de la secuencia y un mapa cuya clave es el identificador del clip. Dos apariciones del mismo archivo pueden necesitar fotogramas diferentes. Si falta una imagen requerida, la operación falla con el nombre del clip.

```mermaid
flowchart TD
  S["Tiempo de composición"] --> A["Filtrar clips activos y visibles"]
  A --> O["Ordenar desde la pista inferior"]
  O --> T["Evaluar claves y transición"]
  T --> I{"Tipo de capa"}
  I -->|Medio| D["Fotograma decodificado"]
  I -->|Generada| G["Texto o geometría"]
  D --> X["Transformar y recortar"]
  G --> X
  X --> M["Máscara y efectos"]
  M --> B["Mezclar sobre la composición"]
  B -->|Otra capa| T
  B -->|Última| R["Canvas del monitor o del codificador"]
```

## Orden y coordenadas

- La primera pista de la lista queda encima. En una pista se dibuja primero el inicio más temprano. Los empates conservan el orden del arreglo. La visibilidad de imagen y el silencio de audio son independientes.
- Se evalúa un clip cuando `start ≤ frame < start + duration`. El fondo inicial lo determina la secuencia. Si el destino tiene otra relación de aspecto se ajusta proporcionalmente y se rellenan los márgenes con negro.
- X e Y desplazan el origen del clip desde el centro, en píxeles de proyecto. El eje Y crece hacia abajo. El medio parte de un ajuste completo dentro de la secuencia. La escala global multiplica los dos ejes y «Altura» multiplica solo Y. Los giros positivos siguen el sentido horario. El recorte se aplica en ejes locales.
- El punto de giro coincide con el centro del medio o de la forma. El texto se ancla al centro o a uno de los lados según la alineación. El pivote libre sigue pendiente.
- En **Composición y máscara**, el ajuste PiP coloca una capa al 28 % en la zona inferior derecha. La división de pantalla puede componerse con dos capas recortadas. Se admiten rectángulo, círculo y triángulo de tamaño relativo fijo, inversión y suavizado del borde. El editor de vértices libres está pendiente.
- La mezcla usa [globalCompositeOperation](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/globalCompositeOperation). Los modos expuestos son normal, multiplicar, trama, superponer, añadir, oscurecer y aclarar.

## Títulos y objetos gráficos

Los títulos se dibujan con Canvas 2D. Escribe saltos de línea para definir tu composición. El subtítulo estático también ajusta por palabras al 86 % del ancho original. Una palabra demasiado larga puede salir del cuadro. Los estilos de subtítulo modifican el clip seleccionado. Las fuentes de sistema varían por dispositivo. Usa Inter Variable o IBM Plex Mono locales para mejorar la portabilidad. El espaciado requiere [letterSpacing](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/letterSpacing).

El rectángulo y el círculo parten de un cuadro del tamaño elegido. Cambia «Altura» para crear una franja o una elipse. Flecha, línea, triángulo y barra se generan con trazados. Barra, contador y máquina de escribir progresan durante la duración local del clip. El contador usa el contenido como número final. Las guías del monitor, los controles y la selección nunca se dibujan en el archivo.

## Cómo verificar

Con las dependencias y Chromium de Playwright instalados, ejecuta `node tests/rendering/canvas.mjs`. Para un Chromium del sistema define `CHROMIUM_PATH`. La prueba comprueba píxeles antes, durante y después de las capas, los cambios de posición, la transparencia por color y el ajuste de aspecto. También ejercita el registro completo de efectos.

Para localizar cortes bruscos en un clip de video consulta [Detección local de escenas](SCENES.md).
