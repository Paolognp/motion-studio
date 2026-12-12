# Desarrollo posterior

Los siguientes trabajos se proponen en orden de dependencia. No tienen fecha comprometida y no forman parte del alcance verificado de 1.0.0.

| Ciclo | Entrega propuesta | Condición para habilitarla |
|---|---|---|
| Fiabilidad | Índice de proyectos con carga parcial, almacenamiento OPFS por bloques, guardado directo con permisos, verificación de concurrencia entre pestañas y migraciones v1 → v2 | Recuperación tras interrupción en cada fase y restauración desde el archivo v1. Medición de memoria con medios largos. |
| Montaje | Inserción y sobrescritura por rango, grupos con sincronía estricta, secuencias anidadas, multicámara, clips compuestos, capas de ajuste, series de imágenes | Validar duración y relaciones tras ediciones enlazadas. Detección de ciclos y pruebas de alineación por canal. |
| Tiempo y movimiento | Reversa, curvas variables de velocidad, Bézier libre, anclajes editables, máscaras de vértices, estabilización, seguimiento de objetos y rostros, rotoscopia | Mapeo temporal invertible, archivos con cadencia variable y pruebas visuales de referencia. |
| Color y rendimiento | Trabajadores de composición con OffscreenCanvas, aceleración WebGPU opcional, LUT .cube, ruedas de color, curvas RGB, HSL, HDR y 4K de larga duración | Comparar con la salida de referencia. Definir espacios de trabajo, transferencia, cuantización y manejo de pérdidas de dispositivo. |
| Sonido | Mezcla por bloques, preservación de tono, reverberación, reducción de ruido, normalización de sonoridad y medición LUFS | Comparar con señales patrón y mediciones publicadas. Preservar sincronía en cada transición. |
| Asistencia local | Transcripción multilingüe, subtítulos inteligentes, traducción, doblaje, voces, eliminación de fondos, clasificación de escenas, detección de momentos destacados, capítulos, reencuadre, recortes automáticos y eliminación reversible de silencios | Informar tamaño y licencia de cada modelo. Medir precisión, memoria y tiempo en CPU y GPU. Confirmar privacidad y derechos de voz antes de usar cualquier proveedor. |
| Investigación visual | Flujo óptico, interpolación real de fotogramas y superresolución | Detectar artefactos y señalar qué cuadros fueron generados. Mantener originales y ofrecer comparación. |
| Ecosistema | Nodos, automatización, API de extensiones, plugins aislados, mercado de plantillas, app de escritorio, edición colaborativa y render distribuido opcional | Contrato versionado, permisos explícitos y pruebas de aislamiento. Ningún flujo remoto debe activarse por defecto. |

Para cada nueva función, incorpora una prueba del modelo, una prueba de exportación con un resultado medible y una actualización de la matriz de capacidades.
