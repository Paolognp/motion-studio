# Guía de uso de Motion Studio

Para empezar en menos de un minuto, abre **Proyectos → Abrir demo** y pulsa **Espacio**. La secuencia *Umbral* dura ocho segundos. Selecciona el primer título en la línea de tiempo, cambia el campo **Texto** del inspector y vuelve al inicio para ver el resultado. Cada apertura de la demo crea una copia editable.

Para revisar el ejercicio completo sin generar los archivos de prueba, descarga [el proyecto de aceptación](evidence/acceptance.motionstudio) y selecciónalo en **Abrir proyecto**. Puedes compararlo con el [video exportado](evidence/acceptance.webm).

## Preparar el ejercicio

Usa un navegador de escritorio con WebCodecs, preferiblemente Chromium reciente. Abre el sitio publicado por HTTPS o el [servidor local](DEPLOYMENT.md). Usa el mismo perfil del navegador al volver a abrir el proyecto.

Puedes practicar con dos videos breves, una imagen y una pista musical propias. El recorrido de referencia utiliza estos cuatro archivos originales.

| Archivo | Contenido | Qué permite comprobar |
| --- | --- | --- |
| `a.webm` | Un segundo rojo y otro azul a 30 FPS | División y reordenación |
| `b.webm` | Dos segundos verdes a 25 FPS | Conversión temporal y fundido |
| `tile.png` | Cuadrado amarillo de 120 × 120 px | Posición y escala animada |
| `signal.wav` | Tono de 3,3 s con un pulso a los 2,5 s | Ganancia y sincronización |

Si tienes el repositorio y el entorno de pruebas configurado, ejecuta `npx playwright test accept.spec.ts` después de compilar. La [prueba automatizada](../tests/e2e/accept.spec.ts) usa FFmpeg nativo y FFprobe para generar y verificar estos archivos en `tests/generated/`. Al editar archivos propios en el sitio basta el navegador.

## Crear la secuencia y ordenar los planos

1. En **Proyectos**, pulsa **Nuevo proyecto**.
2. Escribe «Prueba de aceptación», selecciona **1280 × 720**, **16:9** y **30 FPS**. Pulsa **Crear proyecto**.
3. Pulsa **Importar** y selecciona los dos videos. También puedes arrastrar los archivos a **Medios**.
4. Importa la imagen. Espera a que aparezca su miniatura.
5. Importa el WAV. Deben aparecer cuatro recursos en la biblioteca. Si abres la miniatura de un video, el monitor **Origen** permite navegar, marcar **I** y **O** e insertar una sección. Para este ejercicio vuelve a **Medios** y usa los archivos completos.
6. Pulsa **+** en `a.webm` y después en `b.webm`. Los dos se colocan consecutivamente en V1.
7. Selecciona el primer clip. Haz clic en la regla temporal cerca de un segundo. Ajusta con **←** y **→** hasta leer `00:00:01:00`. Pulsa **Dividir** o **Ctrl/⌘ + K**.
8. Selecciona el segundo fragmento de `a.webm`. Para practicar un recorte, arrastra su extremo derecho hacia dentro y luego deshazlo con **Ctrl/⌘ + Z**. Así se conserva la unión para el intercambio.
9. Selecciona `b.webm` y pulsa **Intercambiar con anterior** o la coma. Selecciona el último fragmento azul y escribe `0.8` en **Duración (s)**. Confirma con **Enter**. El orden debe ser rojo, verde y azul.

![Biblioteca, monitor, inspector y pistas del editor](img/edicion.png)

## Superponer y animar

10. En la barra de la línea de tiempo elige **+ Pista → Imagen**. Las pistas de arriba se ven sobre las inferiores.
11. Pulsa **Inicio** para situar el cabezal en cero. Añade `tile.png` con **+** y establece su duración en tres segundos.
12. Con la imagen seleccionada escribe **20** en **Escala %**, **−400** en **Posición X** y **−160** en **Posición Y**. El cuadrado debe quedar arriba a la izquierda. El punto de origen está en el centro del cuadro.
13. Vuelve al inicio y pulsa **T +** en la barra superior. Cambia el campo **Texto** a «MOTION».
14. Fija **Duración (s)** en `1.5`. El título debe desaparecer antes del segundo dos.
15. Selecciona el clip verde. Abre **Transiciones → Entrada → Fundido cruzado** y usa 15 fotogramas. Si aparece un error, confirma que rojo y verde estén contiguos en V1. La superposición acorta esa pista medio segundo. Las demás pistas conservan su posición.
16. Vuelve a seleccionar la imagen y pulsa **Inicio**. Haz clic en el rombo junto a **Escala %** para fijar la primera clave en 20. Sitúa el cabezal en `00:00:00:15` y cambia la escala a 35. Con la propiedad animada, el cambio crea la segunda clave. Reproduce el primer segundo para observar el crecimiento.

Consulta [transiciones](TRANSITIONS.md), [fotogramas clave](KEYFRAMES.md) y [composición](COMPOSITION.md) para ajustar el resultado.

## Mezclar, guardar y recuperar

17. Pulsa **Inicio** y añade `signal.wav` con **+**. Comprueba que empiece en cero sobre A1. Para una canción más larga, recorta su extremo derecho hasta el final del montaje.
18. Selecciona el clip de sonido y cambia **Volumen %** a 50. En **Audio** observa el medidor de A1 y el canal principal. Si utilizas videos con sonido propio, ajusta también sus niveles. El control de volumen del monitor solo cambia lo que escuchas durante la edición.
19. Pulsa **Espacio** para reproducir y pausar. Si el equipo pierde fluidez, cambia la calidad del monitor a ½ o ¼. La resolución de exportación se configura por separado.
20. Pulsa el icono de guardar o **Ctrl/⌘ + S**. Espera a leer **Guardado**.
21. Recarga la pestaña.
22. Comprueba que siguen disponibles cuatro recursos y seis clips. En el proyecto de referencia la secuencia dura `00:00:03:09`, es decir, tres segundos y nueve fotogramas.

![Controles de mezcla y medidores por pista](img/mezcla.png)

## Exportar y comprobar el resultado

23. Pulsa **Exportar**. Selecciona WebM, VP8, 1280 × 720, 30 FPS y audio Opus a 48 kHz. Usa el intervalo completo y pulsa **Exportar ahora**. Si el navegador rechaza el codificador, revisa las [alternativas de exportación](EXPORT.md).
24. Espera a que termine la validación y pulsa **Descargar**. Guarda el resultado antes de cambiar de proyecto o recargar la página.
25. Abre el archivo descargado en otro reproductor o en una pestaña independiente.
26. Comprueba el orden de los fondos, la transición inicial, el título temporal y el crecimiento del cuadrado. Baja el volumen antes de escuchar el tono de prueba. El pulso debe coincidir con el cambio a azul a los 2,5 segundos. El [registro de validación](evidence/validation.json) contiene las medidas de la exportación de referencia.

## Conservar una copia editable

27. Cierra la exportación. Pulsa el nombre del proyecto en la barra superior y elige **Descargar proyecto completo**. El archivo `.motionstudio` incluye medios y decisiones de montaje. La opción **Proyecto ligero sin originales** requiere conservar los archivos fuente y usar **Vincular** cuando falten.
28. Vuelve a **Proyectos** mediante el logotipo. Pulsa **Abrir proyecto** y selecciona el archivo completo recién descargado.
29. Selecciona el título en T1 y sustituye «MOTION» por «EDITABLE». Comprueba que el monitor cambia, que el audio se reproduce y que la nueva copia se guarda con su propio identificador.

**Conserva la copia completa fuera del navegador.** El almacenamiento local puede perderse al borrar los datos del sitio o cambiar de perfil. Revisa [almacenamiento y recuperación](STORAGE.md) y el [formato del proyecto](PROJECT_FORMAT.md). Para seguir practicando, abre **Aprender** o consulta las [18 lecciones](LEARNING.md).
