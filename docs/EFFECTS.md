# Efectos por clip

En **Color** o **Composición**, selecciona una capa visual y añade un efecto. El inspector permite ajustar el valor, activar o desactivar el efecto, subirlo o bajarlo en la lista, restablecerlo o eliminarlo. El rombo anima el parámetro principal. El restablecimiento recupera los valores predeterminados y borra las claves de ese efecto. La eliminación retira también las claves asociadas.

Copiar y pegar agrega la configuración al final de la pila y genera identificadores nuevos. Los ajustes guardados se conservan como preferencias pequeñas en el almacenamiento local del navegador. Copia y ajustes guardan valores base, color, suavizado y estado de activación. Las claves se preservan dentro del proyecto y se editan en Motion.

## Parámetros

El registro en [effects.ts](../src/core/effects.ts) es la fuente de nombres, descripciones, límites, valores iniciales y pasos. Los valores se acotan al ejecutar el efecto.

| Grupo | Control principal | Intervalo |
| --- | --- | --- |
| Brillo, contraste, saturación | Factor | 0–3 |
| Exposición | Potencia de dos sobre RGB codificado | −4 a 4 |
| Temperatura, matiz | Corrección relativa por canal | −1 a 1 |
| Luces, sombras, blancos, negros | Corrección ponderada por luma | −1 a 1 |
| Gamma | Exponente inverso | 0,2–3 |
| Monocromo, sepia, inversión, viñeta, opacidad | Intensidad | 0–1 |
| Desenfoque | Radio en píxeles de proyecto | 0–50 |
| Nitidez | Realce de diferencias con los cuatro vecinos | 0–3 |
| Pixelar | Tamaño de bloque en píxeles de proyecto | 1–150 |
| Clave de color | Tolerancia | 0–1 |

El contorno de texto y la sombra del objeto se aplican al crear el contenido de la capa, antes de la pila. La opacidad de transformación se aplica al mezclar la capa final. El mecanismo permite apilar varios efectos del mismo tipo.

## Clave de color

Elige **Clave de color**, selecciona el fondo y ajusta la tolerancia. Para cada píxel calcula la distancia euclídea en RGB de 8 bits y la divide por la diagonal del cubo RGB. La cobertura es cero hasta la tolerancia, aumenta linealmente en el tramo de suavizado y multiplica el alfa original. Se recomienda una capa debajo para revisar bordes. Para ajustar la fuerza global de la capa se puede usar opacidad. La supresión de contaminación cromática, la intensidad independiente del recorte y la segmentación por IA están pendientes.

## Coste y portabilidad

El compositor procesa los efectos habilitados en orden sobre una capa aislada del tamaño de salida. Usa dos superficies temporales reutilizables. Aprovecha [Canvas 2D filter](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/filter) cuando existe y recurre a operaciones de píxeles en otros casos. El desenfoque alternativo emplea un filtro de caja separable. Es posible observar diferencias entre motores, escalas de previsualización y redondeos.

Con 1920 × 1080, cada superficie RGBA sin comprimir necesita unos 7,9 MiB. Las operaciones de CPU que leen y devuelven píxeles pueden requerir copias adicionales. Si la vista previa pierde fluidez, reduce su resolución o desactiva temporalmente los efectos costosos. Verifica antes de exportar que los efectos deseados estén activos.
