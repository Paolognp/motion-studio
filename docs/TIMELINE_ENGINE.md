# Motor de línea de tiempo

El núcleo de edición vive en [timeline.ts](../src/core/timeline.ts). Cada operación recibe un borrador de secuencia, pista o clip. No abre archivos, no usa React y no toca los originales. [Timeline.tsx](../src/ui/Timeline.tsx) convierte las coordenadas del puntero en fotogramas. Mientras se arrastra un borde o un clip se ve un borrador, y al soltar se confirma una sola edición. Escape descarta el arrastre.

## Modelo temporal

```mermaid
flowchart TD
  A[Activo y duración en segundos] --> B[Capacidad en cuadros de secuencia]
  B --> C[Comprobar entrada y velocidad]
  D[Posición del cabezal] --> E[Filtrar clips activos]
  E --> F[Tiempo local del clip]
  C --> G[Calcular posición de origen]
  F --> G
  F --> H[Interpolar claves]
  G --> I[Imagen o audio de la fuente]
  I --> J[Composición]
  H --> J
```

Las posiciones de edición pertenecen a la rejilla de [timecode](TIMECODE.md). El extremo final se excluye. Un corte en el cuadro 120 de un video de 300 cuadros deja dos intervalos de 120 y 180. El de la derecha comienza en la fuente en `offset + 120 × speed`. El de la izquierda conserva su identificador y el de la derecha obtiene uno nuevo. Ambos apuntan al mismo activo. Si el clip se reproduce a un cuarto de velocidad, cortar en el cuadro 101 hace avanzar la referencia de origen en 25,25 cuadros, sin redondearla.

La duración de la secuencia es el máximo entre el mínimo configurado y los extremos finales de todos los clips. Bloquear, ocultar o silenciar una pista conserva esa duración. Los marcadores no alargan la secuencia.

## Edición práctica

| Acción | Control | Resultado |
| --- | --- | --- |
| Seleccionar y mover | V y arrastre | Cambia el comienzo. Arrastrar verticalmente lleva la selección de una pista a otra compatible. |
| Reordenar | Coma o punto | Intercambia el clip con su vecino anterior o siguiente sin alterar la duración total. Se requieren clips sin solape ni vínculo. |
| Ampliar la selección | Mayús, Ctrl o ⌘ y clic | Añade o quita grupos enteros. Ctrl/⌘ A selecciona las pistas desbloqueadas. |
| Recortar | Borde del clip, o T y arrastre | Desplaza el punto de entrada o el extremo final sin cambiar la velocidad. |
| Cuchilla | B y clic interior | Divide el clip y sus compañeros vinculados que atraviesan el punto. |
| Dividir en cabezal | Ctrl/⌘ K | Divide la selección. Sin selección divide todas las pistas desbloqueadas que atraviesan el cabezal. |
| Borrar | Supr o Retroceso | Deja el hueco en su lugar. |
| Borrar y cerrar | Mayús y Supr | Retira los intervalos eliminados de cada pista afectada. Los solapamientos retenidos protegen el material restante. |
| Ripple | R y arrastre | Acorta o alarga un borde y desplaza los clips posteriores de esa pista. |
| Roll | Herramienta de corte adyacente y arrastre | Mueve la frontera de dos clips contiguos. Conserva los extremos externos. |
| Slip | Herramienta de contenido y arrastre | Desplaza el intervalo fuente sin mover el clip ni cambiar su duración. |
| Slide | Herramienta de deslizamiento y arrastre | Mueve el clip central y recorta los dos vecinos contiguos para ocupar el espacio. |
| Vincular o desvincular | Ctrl/⌘ G o Ctrl/⌘ Mayús G | Agrupa clips de una o varias pistas. |
| Copiar, pegar, duplicar | Ctrl/⌘ C, V, D | Copia la edición en la secuencia actual. Pega en el cabezal o duplica al final de la selección. |
| Marcadores | M, bandera de la barra o de la regla | Añade un marcador. La bandera abre nombre, posición, categoría, color, descripción y descargas CSV y JSON. |
| Snapping | S o imán | Atrae los bordes a cortes, marcadores, claves, cabezal o límites. Alt suspende el ajuste durante el arrastre. |
| Navegación | ↑ y ↓ | Salta al corte anterior o siguiente. |
| Zoom | +, −, rueda con Ctrl/⌘ o barra | Ajusta el tamaño horizontal. La tecla de barra inversa vuelve a encuadrar la secuencia. |

Para editar una pista, pulsa su nombre o sus tres puntos. Se puede cambiar nombre, altura, volumen y orden, cerrar todos los huecos o eliminar la pista tras confirmar. El candado bloquea el contenido. El ojo controla la imagen. Silencio y Solo actúan sobre audio. La pista superior se compone en primer plano. Una pista de audio recibe clips de audio y las demás aceptan elementos visuales. El orden inicial deja una pista de títulos, dos capas visuales y una pista de audio.

## Reglas y límites

- Las claves se expresan en tiempo local. Al recortar la izquierda restamos el desplazamiento a sus tiempos. Se conservan incluso las claves fuera del intervalo visible para no alterar la curva. Los fundidos de borde se limitan a la duración disponible. Si se corta en mitad de un fundido, este se ajusta al fragmento de su lado y puede cambiar de forma.
- El fundido cruzado se configura en la entrada del segundo clip contiguo. El segundo y los posteriores en esa pista se adelantan. Con dos clips de 150 cuadros y solape de 30, la duración resultante es 270 cuadros, equivalentes a 9 s a 30 fps. Para reajustar el corte conviene quitar primero la transición. Las ediciones posteriores no reconstruyen automáticamente sus relaciones.
- Se rechazan duraciones nulas, comienzos negativos, recortes fuera de la fuente y operaciones de vecinos sin material suficiente. Roll y Slide validan ambos lados antes de modificar el borrador. No hay relleno de cuadros sintéticos.
- Los movimientos horizontales vinculados conservan las separaciones. La transferencia vertical de una selección de varias pistas se limita al eje temporal. El vínculo agrupa selección, traslado, copia, corte y eliminación. El recorte de borde y Slip también sincronizan pares vinculados del mismo origen que tienen idénticos intervalos y velocidad. El inspector actúa sobre un solo clip. Una edición ripple desplaza solo la pista editada. Revisa la sincronía si hay vínculos en otras pistas.
- Las superposiciones están permitidas. Mover un clip encima de otro no elimina los datos subyacentes. Para reordenar varios clips de forma inequívoca se puede usar una pista libre como espacio temporal y después cerrar huecos.
- Solo se montan clips cercanos al área visible. La forma de onda dibuja los picos de las muestras correspondientes al tramo visible de la fuente. El zoom cambia la densidad del dibujo hasta el detalle de la caché. La miniatura es una referencia del activo, no una tira de fotogramas actualizada en cada recorte.

Las pruebas de estas reglas están en [timeline.test.ts](../tests/unit/timeline.test.ts). Para ejecutarlas por separado, usa `npx vitest run tests/unit/timeline.test.ts`.
