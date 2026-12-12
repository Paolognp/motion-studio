# Seguridad, privacidad y recuperación

## Flujo de información

En la edición normal, el sitio sirve únicamente su interfaz, fuentes de texto y componentes estáticos. La aplicación no implementa telemetría, cuentas, análisis remoto, anuncios ni API externas de procesamiento. El alojamiento recibe las solicitudes HTTP de esos recursos. La compilación y la preparación para publicación descargan dependencias de desarrollo y archivos de código fuente públicos. Los medios que el usuario elige no participan en ese proceso.

Los originales quedan en el disco de origen y se conserva una copia local por proyecto al guardar. El navegador almacena metadatos, miniaturas, picos y versiones en IndexedDB bajo el origen. La política de privacidad del dispositivo y el perfil del navegador sigue siendo relevante. No hay cifrado propio, contraseñas ni sincronización en nube. Una exportación ligera puede contener nombres, textos, miniaturas y datos de señal sensibles. Las copias completas contienen también los medios de la biblioteca que no se usaron en la secuencia.

**Evita compartir el origen con sitios no confiables.** El almacenamiento web se separa por origen y no por ruta. Un sitio publicado en otra ruta bajo el mismo dominio podría acceder a la base. Para contenidos sensibles usa un perfil separado y un origen exclusivo que controles. La URL con el identificador local no es un enlace de colaboración.

## Controles

- La compilación de producción limita scripts, workers, imágenes y conexiones con CSP. Permite la compilación de WebAssembly y URL Blob. Las cadenas de proyecto no se evalúan como programas. Zod trabaja sin compilación dinámica de esquemas.
- El sondeo acepta contenedores explícitos con fuentes Blob. Se omiten listas de reproducción de red. Para SVG se usa una gramática restringida y un PNG reconstruido. [Reglas completas](SVG.md).
- El importador de proyectos comprueba versión, rangos, identificadores, referencias y orden de entradas. Los bloques binarios se comprueban con SHA-256. Una huella detecta daños accidentales. No demuestra la identidad del autor. El formato carece de firmas y cifrado.
- FFmpeg recibe rutas internas y un conjunto limitado de operaciones. Se monta WORKERFS en lectura y se termina el worker al cancelar. Hay límites independientes de resolución y memoria. Los decodificadores del navegador y los binarios de terceros siguen siendo superficies de riesgo. Evita archivos de procedencia desconocida.
- El navegador limita CPU y almacenamiento. Si se alcanza la cuota, mantén la pestaña abierta y genera una copia completa. Comprueba el resultado antes de liberar espacio. Los límites de tamaño no protegen contra todas las imágenes o flujos comprimidos malformados.
- GitHub Actions publica únicamente desde main. Evita almacenar credenciales y medios privados dentro del repositorio. Actualiza paquetes por versiones revisadas, recalcula huellas solo tras revisar el origen y repite todas las pruebas.

## Control del usuario

En el menú del proyecto puedes descargar una copia editable completa. Inicio permite archivar o eliminar con confirmación. Al eliminar un proyecto se eliminan sus registros multimedia y versiones. Retirar una referencia de la biblioteca puede dejar archivos asociados a versiones anteriores. Para borrar todos los datos del sitio, primero descarga y valida los respaldos y después utiliza la configuración del navegador. Los archivos que ya descargaste al disco deben eliminarse por separado.

Consulta [almacenamiento y recuperación](STORAGE.md), [cuotas del navegador](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) y [ciclo del servicio local](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API).
