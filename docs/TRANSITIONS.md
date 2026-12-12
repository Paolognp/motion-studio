# Transiciones y solapamiento

Selecciona un clip visual y abre **Inspector → Transiciones**. Los selectores de entrada y salida ajustan el efecto, la duración en cuadros y la curva. La duración se limita al material del clip. La entrada progresa desde el primer cuadro local. La salida llega a su extremo en el último cuadro visible.

## Fundido cruzado

Coloca dos clips consecutivos en la misma pista. Selecciona el segundo y elige **Entrada → Fundido cruzado**. El motor mueve su inicio hacia la izquierda y desplaza los clips posteriores de esa pista. Las demás pistas mantienen sus posiciones. El solapamiento consume material visible y conserva los puntos de origen. Si no hay duración suficiente, si hay un hueco o si existe un solapamiento manual incompatible, el editor rechaza el cambio.

A 30 FPS, dos clips de 150 cuadros con una transición de 30 cuadros ocupan 270 cuadros o 9 segundos. En el cuadro 135, el primero se dibuja completo y el segundo con alfa 0,5 para una curva lineal. Así se evita oscurecer el fondo dos veces. El audio del solapamiento válido usa ganancias complementarias. La prueba de Canvas comprueba una combinación rojo/azul con tolerancia de un nivel por redondeo.

Para deshacer el solapamiento selecciona «Ninguna» en la entrada. Un movimiento manual posterior puede romper la relación temporal. En ese caso, el efecto de entrada sigue aplicado y al retirarlo se preservan las posiciones de los clips. Revisa la unión y vuelve a aplicar la transición si corresponde.

## Efectos de borde

| Opción | Resultado |
| --- | --- |
| Fundido | Ajusta la opacidad sobre la capa inferior o el fondo. |
| A negro o a blanco | Mezcla con un plano de color en la capa del clip. Para un paso por negro completo configura salida y entrada en clips contiguos. |
| Deslizar | Desplaza la capa usando el ancho o alto de la secuencia, en la dirección indicada. |
| Barrido | Modifica la fracción visible horizontal en coordenadas locales. |
| Zoom | Combina escala y opacidad. |
| Desenfoque | Aplica un desenfoque de hasta 28 píxeles de secuencia junto al fundido. |

Los efectos de borde visuales tienen intensidad predeterminada y se alinean al inicio o al final. Configura fundidos de audio independientes si los necesitas. La sincronización de varios clips vinculados en otras pistas al crear un solapamiento, la intensidad libre y el ajuste centrado con material externo a los puntos de corte quedan pendientes.
