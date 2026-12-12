# Animación por fotogramas clave

## Ejercicio práctico

1. Coloca una imagen durante tres segundos y sitúa el cabezal al inicio.
2. En **Transformar**, establece «Escala %» en 60 y activa el rombo.
3. Avanza un segundo y escribe 100 en la misma propiedad. Una propiedad animada recibe una nueva clave al modificarla en otro cuadro.
4. Abre **Motion** y elige esa propiedad. Usa las flechas para ir a la primera clave y cambia su curva a «Suave». Reproduce o exporta la secuencia.

El rombo relleno indica una clave en la posición actual. Púlsalo para retirarla. El panel de animación permite mover una clave mediante el cuadro local, copiarla, pegarla en otra posición compatible o eliminar todas las de la propiedad. Una posición ocupada impide pegar sobre la clave existente. Al editar con el cabezal fuera del clip se usa el extremo más cercano. El gráfico normaliza la amplitud de la propiedad y muestra 101 muestras. El cálculo de salida evalúa el instante solicitado directamente.

## Contrato

Cada entrada contiene `id`, `property`, `frame`, `value` y `ease`. El tiempo local es el cuadro de secuencia menos el inicio del clip. Los recortes y divisiones pueden mantener claves fuera del tramo visible para conservar las curvas. Al cambiar la velocidad, el motor de edición reubica las claves según la nueva duración.

Las propiedades animables son posición, escala, multiplicador de altura, rotación, opacidad, tamaño del texto o forma, volumen, panorama y el valor principal de cada efecto. Los efectos se direccionan mediante `fx:<id>`; el orden de la pila puede cambiar sin romper la asociación.

La función [valueAt](../src/core/keys.ts) localiza las claves anterior y posterior de la propiedad sin exigir un orden de inserción. Sin claves devuelve el valor base. Fuera del intervalo conserva el valor del extremo más cercano. Entre dos claves A y B utiliza el cociente normalizado `u = (f − A.frame) / (B.frame − A.frame)` y calcula `A.value + (B.value − A.value) × g(u)`. La clave izquierda elige la curva.

| Curva | g(u) para 0 ≤ u ≤ 1 |
| --- | --- |
| Lineal | u |
| Mantener | 0 hasta llegar a 1 |
| Acelerar | u² |
| Frenar | 2u − u² |
| Suave | 3u² − 2u³ |

Los ajustes Fade, Slide, Scale, Pop y Bounce escriben claves normales en una propiedad. Sustituyen las claves del intervalo de entrada o salida afectado. Los tiradores Bézier libres quedan pendientes. Para el audio, la implementación traduce las curvas a eventos de Web Audio. Consulta [el motor de audio](AUDIO_ENGINE.md).
