# Arquitectura de Motion Studio 1.0.0

Motion Studio se distribuye como un sitio estático. El navegador lee los archivos que el usuario elige, ejecuta la composición y crea la descarga. La dirección tras `#` identifica un proyecto de la base local. Copiar esa URL a otro equipo no transfiere el montaje. Para trasladarlo, descarga un [proyecto completo](PROJECT_FORMAT.md).

## Componentes y dependencias

```mermaid
flowchart TD
  A[Interfaz React] --> B[Sesión de proyecto]
  B --> C[Modelo y operaciones temporales]
  B --> D[IndexedDB]
  B --> E[Importación y copias]
  E --> C
  C --> F[Monitor interactivo]
  C --> G[Cola de entrega]
  F --> H[Decodificación y Canvas]
  G --> H
  F --> I[Web Audio]
  G --> I
  H --> J[Codificación de video]
  I --> K[Mezcla offline]
  J --> L[Multiplexación]
  K --> L
  L --> M[Validación y descarga]
  G --> N[FFmpeg bajo demanda]
  N --> M
```

| Responsabilidad | Entrada principal | Contrato |
| --- | --- | --- |
| Navegación | [App.tsx](../src/app/App.tsx) | Crea, duplica, abre y elimina proyectos. Gestiona preferencias, estados de carga y navegación por identificador. |
| Edición | [Editor.tsx](../src/app/Editor.tsx), [types.ts](../src/app/types.ts) | Coordina selección, paneles, secuencia activa, inserciones y acciones de usuario. |
| Estado | [useProject.ts](../src/app/useProject.ts), [db.ts](../src/app/db.ts) | Separa metadatos editables de los `Blob` originales. Centraliza historial, escrituras y restauración. |
| Dominio | [model.ts](../src/core/model.ts), [timeline.ts](../src/core/timeline.ts) | Estructuras TypeScript y operaciones sobre borradores. Se pueden probar sin interfaz gráfica. |
| Archivo | [format.ts](../src/core/format.ts) | Valida la estructura con Zod y relaciona cada activo con sus datos de origen. |
| Medios | [import.ts](../src/core/import.ts), [decoder.ts](../src/core/decoder.ts) | Reconoce contenedores, comprueba la decodificación, calcula picos y entrega imágenes por tiempo de presentación. |
| Composición | [composition.ts](../src/core/composition.ts), [keys.ts](../src/core/keys.ts), [effects.ts](../src/core/effects.ts) | Calcula parámetros animados, dibuja capas y aplica efectos tanto para monitor como para entrega. |
| Sonido | [audio.ts](../src/core/audio.ts), [usePlayer.ts](../src/app/usePlayer.ts) | Construye el grafo de audio, proporciona el reloj de reproducción y genera la mezcla de salida. |
| Entrega | [Deliver.tsx](../src/ui/Deliver.tsx), [export.ts](../src/core/export.ts) | La interfaz organiza trabajos. El motor recibe un proyecto, una secuencia, referencias locales, ajustes y una señal de cancelación. |
| Herramientas | [ffmpeg.ts](../src/core/ffmpeg.ts), [Tools.tsx](../src/ui/Tools.tsx) | Trabajador bajo demanda para conversiones, proxies y rutas de codificación compatibles. |

Los módulos de `src/core` funcionan sin React. Los de audio, decodificación y render dependen de las API del navegador, de modo que el conjunto de pruebas combina operaciones en Node.js con recorridos completos en Chromium.

## Del disco a la secuencia

```mermaid
flowchart TD
  A[Selección o arrastre] --> B{Tipo de entrada}
  B -->|SRT o VTT| C[Leer intervalos y texto]
  C --> D[Pista de subtítulos]
  B -->|Imagen| E[Validar firma y dimensiones]
  E --> F[Miniatura]
  B -->|Audio o video| G[Inspeccionar pistas y tiempos]
  G --> H{Decodificación viable}
  H -->|Sí| I[Picos de audio y miniatura]
  H -->|No| J[Aviso de incompatibilidad]
  F --> K[Activo y referencia local]
  I --> K
  K --> L[Elegir entrada y salida]
  L --> M[Crear clip por referencia]
  D --> N[Secuencia editable]
  M --> N
```

Cada activo importado recibe una identidad propia. Duplicar un clip reutiliza su fuente. Importar dos veces el mismo archivo crea dos activos. El lector rechaza archivos vacíos o de más de 1 GiB. El [subconjunto SVG admitido](SVG.md) se valida y se convierte a PNG. PNG, JPEG, WebP y GIF se abren como imágenes fijas. Las pistas de video y sonido se comprueban por contenedor y capacidad de decodificación. Los subtítulos SRT y VTT se convierten en clips de texto temporizados. El límite de entrada de subtítulos es de 2 000 000 bytes. Para formatos dudosos, prueba la [conversión local](FFMPEG.md) con un fragmento pequeño.

## Vista previa y entrega

El [motor temporal](TIMELINE_ENGINE.md) mantiene una rejilla de cuadros por secuencia. El monitor obtiene el tiempo del reloj de audio y puede saltar actualizaciones gráficas bajo carga. Un trabajo de exportación guarda la edición seleccionada, monta su propio decodificador y calcula cada tiempo a partir del índice del cuadro de salida. Así, ajustar la escala del monitor o activar [proxies](PROXY_WORKFLOW.md) deja intacta la resolución de entrega y la lectura final de originales.

Las dos vías comparten [compositor](COMPOSITION.md), [interpolador](KEYFRAMES.md) y [reglas de audio](AUDIO_ENGINE.md). Guías, tiradores, selección y controles pertenecen a la interfaz y quedan fuera de la imagen. Una transición o efecto que deba aparecer en la descarga debe programarse en el núcleo y contar con una prueba de fotogramas.

La decodificación de un clip de video usa un lector independiente para que dos instancias del mismo archivo puedan mostrar tiempos distintos. El lector avanza por marcas de presentación y mantiene muestras próximas. Al dejar de necesitar una instancia, cierra sus recursos. Las imágenes fijas activas se comparten por activo. El compositor trabaja con Canvas 2D. La composición JavaScript y algunos filtros por píxel siguen en el hilo principal. FFmpeg se ejecuta en su propio trabajador de un hilo. La ruta de [WebCodecs](WEBCODECS.md) comprueba los códecs disponibles antes de comenzar.

## Decisiones de extensión

- Un cambio de modelo requiere mantener juntos los tipos, los valores iniciales y el esquema de archivo. Si cambia la interpretación de datos existentes se necesita una nueva versión y una migración explícita.
- Para agregar una operación temporal, implementa primero la función de dominio y sus límites, después una edición reversible en la interfaz y una prueba de interacción.
- Para una salida nueva, añade validación de configuración, detección de capacidad, cancelación y verificación con un lector independiente. La ruta correspondiente debe figurar en [Exportación](EXPORT.md).
- Los análisis locales futuros pueden devolver candidatos a marcadores o intervalos mediante un módulo independiente. La sesión debería aplicar los cambios elegidos por el usuario como una sola edición reversible. No hay un sistema general de plugins ni inferencia automática integrada.

Consulta [Almacenamiento](STORAGE.md), [Renderizado](RENDERING.md) y [Rendimiento](PERFORMANCE.md) antes de ampliar los límites de trabajo.
