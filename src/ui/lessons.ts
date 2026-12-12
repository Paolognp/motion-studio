import type { Copy } from '../core/templates'

// Every lesson opens a fresh copy of the same editable sample, so exercises can
// build on known tracks without touching another project.
export function lessons(t: Copy) {
  function lesson(
    title: string,
    goal: string,
    explanation: string,
    first: string,
    second: string,
    practice: string,
  ) {
    return { title, goal, explanation, steps: [first, second], practice }
  }
  return [
    lesson(
      t('Primer recorrido', 'First steps'),
      t('Localiza los cuatro paneles del editor.', 'Find the four editing panels.'),
      t(
        'Los medios están a la izquierda, el monitor en el centro, el inspector a la derecha y la línea de tiempo abajo.',
        'Media is on the left, the monitor in the center, the inspector on the right and the timeline below.',
      ),
      t(
        'Abre la copia de práctica y pulsa Espacio para reproducir.',
        'Open the practice copy and press Space to play.',
      ),
      t(
        'Pausa y selecciona el primer título en la línea de tiempo.',
        'Pause and select the first title on the timeline.',
      ),
      t(
        'Avanza fotograma a fotograma con → y observa cuándo aparece la leyenda.',
        'Step through with → and note when the label appears.',
      ),
    ),
    lesson(
      t('Importar medios', 'Importing media'),
      t('Añade una imagen desde tu equipo.', 'Add an image from your device.'),
      t(
        'La biblioteca contiene fuentes. Cada clip utiliza una referencia a una de ellas.',
        'The bin stores source media. Each clip refers to one of those sources.',
      ),
      t('Usa Importar y elige un PNG o JPEG local.', 'Choose Import and select a local PNG or JPEG.'),
      t('Localiza la miniatura por nombre y pulsa +.', 'Find its thumbnail by name and press +.'),
      t(
        'Añade la misma foto dos veces y comprueba cuántas fuentes hay.',
        'Use the same picture twice and count the sources.',
      ),
    ),
    lesson(
      t('Montaje multipista', 'Multitrack editing'),
      t('Distingue capas de imagen y sonido.', 'Identify visual and sound layers.'),
      t(
        'Una pista visual superior cubre las inferiores según su opacidad. El sonido se suma por separado.',
        'Upper visual tracks cover lower ones according to opacity. Audio is mixed separately.',
      ),
      t('En el segundo uno, oculta la pista de títulos.', 'At one second, hide the title track.'),
      t('Vuelve a mostrarla y silencia A1.', 'Show it again, then mute A1.'),
      t(
        'Deja solo la imagen y la música durante la previsualización.',
        'Preview just the background image and music.',
      ),
    ),
    lesson(
      t('Corte y recorte', 'Cut and trim'),
      t('Construye dos clips desde uno.', 'Turn one clip into two.'),
      t(
        'Dividir crea un corte en el cabezal. Recortar cambia el intervalo visible.',
        'A split cuts at the playhead. Trimming changes the visible interval.',
      ),
      t(
        'Selecciona el primer fondo y sitúa el cabezal a los dos segundos.',
        'Select the first background and place the playhead at two seconds.',
      ),
      t(
        'Pulsa Ctrl o ⌘ más K. Arrastra el extremo del primer fragmento hacia la izquierda.',
        'Press Ctrl or ⌘ plus K. Drag the first section’s end to the left.',
      ),
      t(
        'Crea medio segundo de espacio y confirma que el audio continúa.',
        'Create a half-second gap and check that sound continues.',
      ),
    ),
    lesson(
      t('Edición no destructiva', 'Non-destructive edits'),
      t('Conserva la fuente mientras pruebas cambios.', 'Keep your source intact while experimenting.'),
      t(
        'La edición afecta a la receta de reproducción. El mismo archivo admite distintas versiones.',
        'Edits change playback instructions. One file can support different versions.',
      ),
      t(
        'Duplica el título con Ctrl o ⌘ más D y modifica su texto.',
        'Duplicate the title with Ctrl or ⌘ plus D and change its wording.',
      ),
      t('Deshaz la edición con Ctrl o ⌘ más Z.', 'Undo with Ctrl or ⌘ plus Z.'),
      t(
        'Recorta un fondo y vuelve a verlo completo en el monitor de origen.',
        'Shorten a background clip and inspect the full image in the source monitor.',
      ),
    ),
    lesson(
      t('Transiciones', 'Transitions'),
      t('Suaviza una entrada de imagen.', 'Soften the start of an image.'),
      t(
        'Un fundido de entrada aumenta la visibilidad del clip durante el intervalo indicado.',
        'A fade-in makes a clip visible over the chosen interval.',
      ),
      t(
        'Selecciona el segundo fondo y abre Transiciones en el inspector.',
        'Select the second background and open Transitions in the inspector.',
      ),
      t(
        'Elige Fundido de entrada y ajusta la duración.',
        'Choose Fade on the incoming side and adjust duration.',
      ),
      t(
        'Compara entradas de 0,3 y 1 segundo alrededor del segundo cuatro.',
        'Compare 0.3 and 1 second fades around the four-second mark.',
      ),
    ),
    lesson(
      t('Títulos', 'Titles'),
      t('Haz legible un título en movimiento.', 'Make a moving title easy to read.'),
      t(
        'El contraste con el fondo y el espacio entre letras influyen en la lectura.',
        'Background contrast and letter spacing affect readability.',
      ),
      t(
        'Selecciona el primer título y escribe dos palabras breves.',
        'Select the first title and type two short words.',
      ),
      t('Ajusta tamaño, color y sombra en el inspector.', 'Adjust size, color and shadow in the inspector.'),
      t(
        'Comprueba que el título no tapa la leyenda en ningún fotograma.',
        'Verify that the title never covers its label.',
      ),
    ),
    lesson(
      t('Subtítulos', 'Captions'),
      t('Sincroniza una frase y crea un archivo SRT.', 'Time a sentence and create an SRT file.'),
      t(
        'Un SRT contiene tiempos y texto. Al componerlos sobre el video, los subtítulos visibles quedan integrados en la imagen.',
        'An SRT stores text and timing. Rendering visible captions into video burns them into the image.',
      ),
      t('En Subtítulos, añade una frase en el segundo uno.', 'Under Captions, add a line at one second.'),
      t('Recorta el extremo y guarda el SRT.', 'Trim its end and save the SRT.'),
      t(
        'Abre el SRT en un editor de texto y coteja las marcas de tiempo.',
        'Inspect the SRT in a text editor and compare timestamps.',
      ),
    ),
    lesson(
      t('Transformaciones', 'Transforms'),
      t('Reubica un elemento dentro del cuadro.', 'Reposition an object inside the frame.'),
      t(
        'X e Y desplazan el centro del objeto. La escala conserva sus proporciones si cambias ambos ejes a la vez.',
        'X and Y move the object center. Uniform scaling keeps proportions.',
      ),
      t(
        'Selecciona la leyenda y cambia X en el inspector.',
        'Select the label and change X in the inspector.',
      ),
      t(
        'Ajusta la escala y después vuelve al centro con X igual a cero.',
        'Adjust scale, then recenter with X set to zero.',
      ),
      t(
        'Crea una versión con la leyenda sobre el título principal.',
        'Place the label above the main title.',
      ),
    ),
    lesson(
      t('Fotogramas clave', 'Keyframes'),
      t('Anima una propiedad entre dos instantes.', 'Animate a property between two instants.'),
      t(
        'Cada clave fija un valor local al clip. La interpolación calcula los valores intermedios.',
        'Each key sets a value at a clip-relative time. Interpolation fills the interval.',
      ),
      t(
        'Selecciona la primera leyenda y crea una clave de posición X al inicio.',
        'Select the first label and key its X position at the start.',
      ),
      t(
        'Avanza un segundo y fija otra clave con X distinto.',
        'Advance one second and set another key with a different X.',
      ),
      t('Compara un movimiento lineal con una entrada suave.', 'Compare linear motion with an ease-in.'),
    ),
    lesson(
      t('Gráficos animados', 'Motion graphics'),
      t('Combina texto y formas.', 'Combine text and shapes.'),
      t(
        'La línea de la demo usa claves de escala. Una forma puede moverse independientemente del texto.',
        'The demo line has scale keys. A shape can move independently of text.',
      ),
      t('Busca Gráficos y agrega un círculo.', 'Find graphics and add a circle.'),
      t(
        'Cambia su color y sitúalo al lado de la leyenda.',
        'Change its color and place it beside the label.',
      ),
      t('Sincroniza la aparición del círculo con la línea.', 'Time the circle to appear with the line.'),
    ),
    lesson(
      t('Corrección de color', 'Color correction'),
      t('Compara dos tratamientos de una imagen.', 'Compare two treatments of an image.'),
      t(
        'La exposición cambia la luz. La saturación cambia la intensidad del color.',
        'Exposure adjusts light. Saturation adjusts color intensity.',
      ),
      t('Abre Color y selecciona el fondo del eclipse.', 'Open Color and select the eclipse background.'),
      t(
        'Reduce la saturación y alterna el efecto para comparar.',
        'Reduce saturation and toggle the effect to compare.',
      ),
      t(
        'Crea una escena en blanco y negro que conserve en color los títulos.',
        'Make a black-and-white scene that keeps its titles in color.',
      ),
    ),
    lesson(
      t('Edición de audio', 'Audio editing'),
      t('Suaviza el final de la música.', 'Soften the music ending.'),
      t(
        'El fundido reduce gradualmente la ganancia hasta el silencio.',
        'A fade-out gradually reduces gain to silence.',
      ),
      t('Selecciona Solstice.wav en A1.', 'Select Solstice.wav in A1.'),
      t('Ajusta el fundido de salida a dos segundos.', 'Set the fade-out to two seconds.'),
      t(
        'Escucha el último compás y compara el cambio al reducir el fundido.',
        'Listen to the final bar and compare a shorter fade.',
      ),
    ),
    lesson(
      t('Mezcla multipista', 'Multitrack mixing'),
      t('Equilibra dos pistas sin saturar la salida.', 'Balance two tracks without clipping the output.'),
      t(
        'Al sumar señales idénticas en fase, duplicar la amplitud aumenta el nivel unos 6 dB.',
        'Summing equal in-phase signals doubles amplitude, an increase of roughly 6 dB.',
      ),
      t(
        'Crea otra pista de audio y arrastra la misma música al inicio.',
        'Create another audio track and drag the same score to its start.',
      ),
      t(
        'En Audio baja ambas ganancias y mira el medidor principal al reproducir.',
        'In Audio, reduce both gains and watch the master meter during playback.',
      ),
      t(
        'Silencia cada pista por turnos y compara el nivel resultante.',
        'Mute each track in turn and compare the resulting level.',
      ),
    ),
    lesson(
      t('Clave de color', 'Chroma key'),
      t('Haz transparente un color concreto.', 'Turn a color transparent.'),
      t(
        'La tolerancia determina qué colores parecidos a la muestra se eliminan.',
        'Tolerance controls which colors close to the sample become transparent.',
      ),
      t(
        'Añade una foto con un fondo uniforme en una pista superior.',
        'Place a photo with a solid background on an upper track.',
      ),
      t(
        'Aplica Clave de color y elige el color de fondo.',
        'Apply Chroma key and choose the background color.',
      ),
      t(
        'Ajusta tolerancia y suavizado para conservar detalles del sujeto.',
        'Adjust tolerance and softness to preserve subject detail.',
      ),
    ),
    lesson(
      t('Proxies', 'Proxies'),
      t('Aligera la edición de un video pesado.', 'Use a lighter copy to edit large video.'),
      t(
        'Un proxy es una copia de menor resolución asociada con el original. Conserva siempre el archivo fuente.',
        'A proxy is a lower-resolution copy linked to its source. Always keep the original.',
      ),
      t('Importa un video corto en la copia de práctica.', 'Import a short video into the practice copy.'),
      t(
        'Genera un proxy en Herramientas y elige su uso en el monitor.',
        'Create a proxy in Tools and enable it in the monitor.',
      ),
      t('Compara el encuadre con y sin proxy.', 'Compare framing with and without the proxy.'),
    ),
    lesson(
      t('Exportar', 'Export'),
      t('Obtén un video reproducible.', 'Produce a playable video.'),
      t(
        'El tamaño de salida y los FPS se eligen al exportar. La calidad del monitor es independiente.',
        'Set output size and FPS at export. Monitor quality is independent.',
      ),
      t(
        'Abre Exportar. Elige WebM a 720p y 30 FPS si está disponible.',
        'Open Export. Choose WebM at 720p and 30 FPS if available.',
      ),
      t(
        'Inicia el trabajo y descarga el archivo terminado.',
        'Start the job and download the finished file.',
      ),
      t(
        'Reprodúcelo fuera del editor. Revisa el título, el cambio de escena y la música.',
        'Play outside the editor. Check title, scene change and music.',
      ),
    ),
    lesson(
      t('Copias de seguridad', 'Backups'),
      t('Conserva una copia editable e independiente.', 'Keep a separate editable copy.'),
      t(
        'El navegador puede borrar los datos del sitio. Un proyecto completo incluye los medios necesarios para reconstruir el montaje.',
        'Site data can be cleared. A full project includes the media needed to rebuild the edit.',
      ),
      t(
        'Descarga el proyecto completo en formato .motionstudio.',
        'Download the full .motionstudio project.',
      ),
      t(
        'En Proyectos, pulsa Abrir proyecto y selecciona esa copia.',
        'In Projects, choose Open project and select the backup.',
      ),
      t(
        'Modifica el título de la copia y comprueba que la música sigue disponible.',
        'Edit the title in the copy and confirm the soundtrack is available.',
      ),
    ),
  ]
}
