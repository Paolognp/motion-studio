# Almacenamiento local, historial y recuperación

## Guardar con seguridad

El indicador junto al nombre indica **Cambios**, **Guardando**, **Guardado** o **Error al guardar**. Espera a que muestre **Guardado** antes de cerrar la pestaña. Ctrl/⌘ S crea una versión manual en este navegador. Para obtener un archivo transportable, pulsa el nombre del proyecto y elige **Descargar proyecto completo**.

El navegador almacena los datos por origen y perfil. Un cambio de dominio, protocolo, puerto o perfil puede presentar una lista vacía aunque la instalación anterior conserve los datos. La ruta tras el dominio no separa las bases de datos. Las aplicaciones publicadas en distintas rutas de un mismo origen pueden compartir acceso a su almacenamiento. Usa un origen de confianza y evita editar simultáneamente el mismo proyecto en varias pestañas. La versión 1 no coordina cambios concurrentes.

## Cómo se conserva una edición

```mermaid
flowchart TD
  A[Acción de edición] --> B[Borrador del modelo]
  B --> C[Historial de la sesión]
  B --> D[Proyecto modificado]
  D --> E[Guardado automático o manual]
  E --> F{Transacción IndexedDB}
  F -->|Correcta| G[Proyecto y fuentes]
  G --> H[Versión cuando corresponda]
  F -->|Error| I[Aviso de guardado]
  D --> J[Copia completa]
  I --> J
  J --> K[Archivo local transportable]
```

[db.ts](../src/app/db.ts) usa Dexie y la base IndexedDB `motion-studio`, esquema 1. El modelo de edición y los binarios se guardan en tablas separadas dentro de una transacción.

| Tabla | Clave | Contenido |
| --- | --- | --- |
| `projects` | `id` | Proyecto actualizado, secuencias, activos, miniaturas, picos de audio y referencias |
| `sources` | `[project, key]` | Un `Blob` por activo del proyecto y un registro adicional por proxy generado. La clave del proxy añade `:proxy` al identificador. |
| `history` | `key` incremental | Copia del modelo con identificador de proyecto, fecha y etiqueta de versión |

Las preferencias pequeñas como idioma, tema, distribución de paneles, calidad de monitor, progreso de lecciones y ajustes guardados usan `localStorage`. Las fuentes y los proyectos no se escriben allí. La cola de exportación, resultados sin descargar, audio decodificado y recursos gráficos de trabajo se mantienen en memoria durante su uso.

El trabajador de servicio administra una caché independiente de recursos estáticos conocidos al compilar. El archivo WebAssembly se guarda bajo demanda tras una solicitud correcta. El trabajador no agrega automáticamente medios de usuario y sus actualizaciones no eliminan las tablas del editor. El espacio disponible depende de las políticas del navegador. La aplicación no implementa cifrado adicional ni sincronización remota.

## Qué se puede recuperar

[useProject.ts](../src/app/useProject.ts) programa el guardado automático tras 280 ms sin nuevos cambios e intenta guardar cuando la pestaña pasa a segundo plano. Si una escritura termina después de nuevas ediciones, su confirmación no marca automáticamente esas ediciones como guardadas. Un cierre forzoso puede perder lo que todavía no llegó a disco.

- **Deshacer y rehacer** operan en memoria sobre hasta 60 estados recientes. Cambios con la misma clave se pueden agrupar si transcurren como máximo 550 ms entre ellos. Las instantáneas contienen datos de edición y miniaturas, sin copiar los archivos originales. Esta pila se reinicia al abrir otra sesión.
- **Versiones e historial** permite recuperar instantáneas guardadas con fecha. Se crea una automática al primer guardado y al guardar tras más de 90 s desde la versión más reciente. Se conservan hasta ocho automáticas. Las manuales se conservan con el proyecto y pueden consumir espacio adicional.
- **Restaurar** aplica el modelo de la versión elegida al proyecto abierto. Se puede deshacer la restauración durante la sesión. Antes de restaurar una versión antigua, descarga una copia completa del estado actual.
- **Archivo independiente** conserva el estado editable descargado. Para verificar una copia completa, ábrela como proyecto nuevo, revisa las pistas y reproduce una sección con cada fuente relevante. Una copia ligera depende de originales externos. Consulta el [formato nativo](PROJECT_FORMAT.md).

## Eliminar y liberar espacio

Quitar un clip de la secuencia conserva su activo. Quitar un activo de la biblioteca pide confirmación y afecta los clips asociados en todas las secuencias. Eliminar la referencia actual puede conservar los bytes locales necesarios para deshacer o restaurar una versión. El tamaño ocupado no tiene por qué descender de inmediato. Una copia completa nueva incluye los activos actuales. Los datos históricos quedan fuera del archivo.

Archivar un proyecto solo cambia su estado en el panel. Para eliminar el proyecto y sus datos locales asociados, usa el menú de proyectos y confirma la eliminación. Se borran los registros correspondientes en las tres tablas. Los archivos originales que permanecen en tu disco y las descargas anteriores quedan intactos.

En **Preferencias** se muestra una estimación de uso y cuota del origen cuando el navegador facilita esa información. Ante un error de almacenamiento, mantén abierta la sesión, descarga y verifica una copia completa, elimina proxies prescindibles o proyectos ya respaldados y prueba a guardar de nuevo. Si una copia completa resulta demasiado grande, conserva los originales por separado y descarga una copia ligera.

Para un borrado general, primero protege todas las copias necesarias. Después elimina los datos del sitio desde la configuración del navegador. Esta operación también puede afectar preferencias, cachés y otras aplicaciones del mismo origen. El modo privado, la limpieza del navegador y las políticas de liberación de espacio pueden hacer desaparecer los datos locales.

La versión 1 usa IndexedDB para los binarios. La detección de OPFS en Preferencias informa sobre el navegador. La aplicación todavía no migra medios a ese sistema de archivos.

### Particularidad de WebKit

Si una transacción falla al clonar un Blob, se reintenta el guardado mediante ArrayBuffer y el tipo MIME original. En esa ruta se admiten hasta 64 MiB por archivo para contener el consumo de memoria. Si ves un error al guardar, conserva la pestaña abierta y descarga una copia completa. El límite afecta también a los proxies almacenados por esta vía.
