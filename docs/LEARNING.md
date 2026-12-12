# Plantillas y centro de aprendizaje

En **Proyectos**, pulsa **Abrir demo**. En español el proyecto se llama *Umbral* y en inglés *Threshold*. Cada apertura crea una copia independiente, con un identificador propio y sus propios recursos locales. En el segundo 0 aparece un eclipse. En el segundo 4 cambian el título y el paisaje. A los 8 segundos termina la música. La secuencia tiene 240 fotogramas a 30 FPS y resolución de 1280 × 720.

La pista del título contiene dos textos con claves de posición. La leyenda y la línea tienen pistas independientes. En V1 hay dos imágenes con animación de escala y fundidos. En A1 hay una pieza sintetizada en PCM mono de 16 bits a 48 kHz. Cambia el título, mueve una clave o divide la música antes de exportar.

## Prácticas guiadas

Abre **Aprender**. Cada lección incluye objetivo, explicación, pasos y un ejercicio. El botón de práctica crea otra copia de la demo. Los ejercicios de clave de color, proxies e importación también piden un archivo del equipo. El progreso lo marca quien practica, sin evaluación automática ni envío de datos. Solo la lista de lecciones marcadas se guarda como preferencia local en `motion.lessons`.

| Lecciones | Contenido |
| --- | --- |
| 1–5 | Recorrido inicial, medios, capas, cortes y edición no destructiva |
| 6–9 | Transiciones, títulos, subtítulos y transformaciones |
| 10–12 | Claves, formas animadas y color |
| 13–16 | Audio, mezcla, clave de color y proxies |
| 17–18 | Exportación y copias completas |

## Catálogo de proyectos editables

Desde **Plantillas**, elige una miniatura. Las portadas son ilustraciones del diseño. La relación de aspecto indicada bajo cada portada corresponde a la secuencia que se crea.

| Formato | Proyectos |
| --- | --- |
| 1920 × 1080 | YouTube horizontal, documental, empresa, clase, intro, cierre, rótulo inferior, pódcast, diapositivas, tutorial y pantalla dividida |
| 1080 × 1920 | Instagram Reel, YouTube Short, TikTok y motivación |
| 1080 × 1350 | Producto |
| 1080 × 1080 | Frase destacada |

Las plantillas comparten un sistema de títulos, leyendas y formas. Varían en composición, duración, paleta, disposición y textos. La pantalla dividida usa dos imágenes simultáneas recortadas. Diapositivas usa tres escenas. El resto parte de dos escenas. Para conservar el trabajo fuera del navegador, exporta una copia completa `.motionstudio`, incluidos los medios.

## Generación y mantenimiento

- `src/core/artwork.ts` genera paisajes y trazos paramétricos en Canvas a partir de semillas reproducibles. El trazado y la compresión JPEG pueden diferir entre motores de navegador.
- `src/core/templates.ts` define el catálogo, los clips, los marcadores, la música sintetizada y la generación de recursos. Los JPEG y el WAV pasan por el mismo lector local que las importaciones.
- `src/ui/lessons.ts` contiene las lecciones en español e inglés. Mantén el orden para preservar la correspondencia del progreso.
- `tests/unit/templates.test.ts` comprueba el modelo de todas las plantillas, la duración, los elementos editables, las lecciones y propiedades del WAV.

Los fondos, el diseño y la partitura se generan con código original de este repositorio. No usan imágenes, canciones ni servicios de terceros.
