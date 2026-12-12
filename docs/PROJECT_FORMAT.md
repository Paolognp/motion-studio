# Formato abierto .motionstudio, versión 1

El archivo es un contenedor binario con manifiesto JSON UTF-8 y datos de origen consecutivos. Un lector independiente puede recuperar la estructura con un lector de enteros, un analizador JSON y SHA-256. El código de referencia está en [format.ts](../src/core/format.ts). Las estructuras editables están en [model.ts](../src/core/model.ts).

## Uso y portabilidad

| Modalidad | Contenido | Cuándo elegirla |
| --- | --- | --- |
| Proyecto completo | Modelo, miniaturas, picos y bytes de cada activo de la biblioteca, incluso si no se usa en una secuencia | Copia de seguridad o traslado a otro equipo |
| Proyecto ligero | El mismo modelo con referencias y recursos de vista previa, sin originales | Compartir la edición si los destinatarios ya tienen los originales |

En el editor pulsa el nombre del proyecto y elige la descarga. Para recuperar una copia, vuelve al inicio y abre el archivo. La importación crea un proyecto independiente con nuevo identificador, fecha de modificación renovada y estado sin archivar. Mantiene las referencias internas entre activos, clips, pistas y secuencias.

En un archivo ligero, abre cada activo marcado como faltante y usa **Vincular**. Elige un archivo del mismo tipo que cubra la duración original y tenga sonido si la referencia lo exigía. El identificador del activo permanece estable y se actualizan todas sus instancias. La versión ligera no contiene hashes de los originales. Verifica visual y auditivamente el reemplazo. Repite la descarga completa cuando termines de vincular.

Las dos modalidades excluyen el historial de la sesión, las versiones locales anteriores, los proxies, la cola de trabajos y las preferencias de la interfaz. Los subtítulos importados permanecen como clips editables. Guarda por separado los archivos originales de subtítulos si necesitas conservar su formato exacto.

## Disposición de bytes

Todos los desplazamientos empiezan en cero. El símbolo `N` representa bytes de JSON, no caracteres.

| Desplazamiento | Tamaño | Interpretación |
| --- | --- | --- |
| 0 | 8 | Secuencia ASCII `MOTION1` seguida del byte LF, hexadecimal `4D 4F 54 49 4F 4E 31 0A` |
| 8 | 4 | Entero sin signo de 32 bits en orden *little-endian*, longitud `N` |
| 12 | N | Objeto JSON codificado en UTF-8 |
| 12 + N | suma de los tamaños | Contenido binario de las entradas, en orden y sin relleno |

El manifiesto tiene cinco campos obligatorios.

| Campo | Tipo | Significado |
| --- | --- | --- |
| `format` | cadena | Valor literal `motionstudio` |
| `version` | entero | Versión 1 del contenedor |
| `complete` | booleano | La modalidad completa exige una entrada por activo |
| `project` | objeto | Modelo de edición con su propio `version` igual a 1 |
| `entries` | lista | Objetos con `id`, `size` en bytes y `hashes`, una lista ordenada de SHA-256 en hexadecimal minúsculo |

Cada entrada corresponde al activo de igual posición en `project.assets`. Los hashes se calculan sobre bloques consecutivos de 8 388 608 bytes, salvo el último si es más pequeño. Cada bloque se verifica por separado. En un archivo ligero, la lista está vacía y el tamaño total es exactamente `12 + N`.

## Estructura de la edición

```mermaid
flowchart TD
  P[Proyecto] --> A[Activos]
  P --> S[Secuencias]
  S --> T[Pistas ordenadas]
  S --> M[Marcadores y master]
  T --> C[Clips e intervalos]
  C -->|assetId| A
  C --> K[Claves y efectos]
  C --> D[Texto o gráfico]
  A -->|id| E[Entrada binaria opcional]
  E --> H[Hashes por bloque]
```

`project.active` identifica una secuencia de `project.sequences`. La primera pista de `tracks` se ve delante de las restantes. Cada clip audiovisual tiene un `assetId`. Un clip de audio puede referenciar el audio incorporado en una fuente de video. Los títulos, gráficos y subtítulos se reconstruyen con datos de edición. Los campos `start` y `duration` son cuadros de secuencia. `offset` admite fracciones para conservar la posición al dividir material con velocidad distinta de 1. Para una descripción completa consulta [Base de tiempo](TIMECODE.md).

## Validación y compatibilidad

El lector verifica la firma, el tamaño del manifiesto, la versión y las relaciones del modelo. Rechaza referencias huérfanas, identificadores de secuencia o activo repetidos, pistas o clips repetidos dentro de una secuencia, muestras fuera de origen, discrepancias de tamaño, hashes alterados y bytes sobrantes. El contenido del manifiesto no está firmado ni cifrado. Los hashes detectan modificaciones de los bloques respecto al manifiesto que los acompaña. No acreditan la identidad del autor.

| Límite de lectura | Valor |
| --- | --- |
| Manifiesto JSON | 64 MiB |
| Activos y entradas | 5 000 de cada tipo |
| Tamaño de una entrada binaria | 2 GiB, hasta 256 bloques |
| Secuencias por proyecto | 1 a 128 |
| Pistas por secuencia | 500 |
| Clips por pista | 10 000 |
| Claves y efectos por clip | 20 000 claves y 256 efectos |
| Dimensiones de secuencia | Entre 16 y 4 096 por lado, hasta 8 294 400 píxeles |
| Frecuencia de secuencia | 1 a 120 fps enteros |

Estos límites de validación no indican capacidad de edición fluida. La importación habitual de una fuente admite hasta 1 GiB. El navegador puede imponer un límite práctico menor al unir datos en un `Blob`. Las miniaturas y las formas de onda ocupan espacio en el JSON incluso en una copia ligera.

La primera versión entiende el esquema 1. El lector rechaza versiones desconocidas. No hay migradores de formatos previos. Una versión futura deberá validar primero el contenedor de origen, convertir de forma explícita los campos modificados y probar la apertura de archivos históricos sin sobrescribirlos.

## Verificación

[Pruebas de formato](../tests/unit/format.test.ts) comprueban el viaje de ida y vuelta, la detección de bytes modificados y las referencias inválidas. [Prueba de revinculación](../tests/e2e/backup.spec.ts) crea dos clips que comparten una imagen, descarga una copia ligera, comprueba la longitud del archivo, vuelve a importar, vincula mediante el selector local y verifica el color real del monitor antes y después de recargar.
