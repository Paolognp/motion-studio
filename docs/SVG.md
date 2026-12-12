# Importación de gráficos SVG

El editor admite un subconjunto de SVG para figuras geométricas sencillas. Al importar `insignia.svg`, Motion Studio comprueba su estructura localmente y crea `insignia.svg.png` con transparencia. Conserva el SVG original en tu equipo si necesitas editar los vectores después. El proyecto completo guarda el PNG. Al ampliar la imagen en el monitor o en la exportación, su detalle queda limitado por la resolución de la rasterización.

## Figuras y sintaxis

- Se admite un único elemento raíz `svg`. Especifica `width` y `height` en píxeles enteros, con sufijo `px` opcional. Si solo indicas `viewBox`, el ancho y el alto de esa caja deben ser enteros. El espacio de nombres SVG habitual es opcional.
- Las formas admitidas son `rect`, `circle`, `ellipse`, `line`, `polyline` y `polygon`. Puedes agruparlas con `g`.
- Para el relleno y el trazo se aceptan valores hexadecimales, una selección de colores de nombre fijo y `none`. También se admiten opacidades numéricas de 0 a 1, ancho de trazo de 0 a 256, terminaciones, uniones y reglas de relleno.
- Los números geométricos deben estar en notación decimal y tener magnitud máxima de 32 768. Los atributos de coordenadas de las formas usan unidades del dibujo. El analizador acepta UTF-8 con sintaxis ASCII y una declaración XML simple opcional.
- Convierte previamente a PNG los diseños con texto, etiquetas de metadatos, comentarios, transformaciones, caminos `path`, gradientes, filtros, animaciones o estilos CSS. El editor rechaza el documento completo si encuentra elementos o atributos fuera del subconjunto.

Un archivo mínimo válido puede tener esta estructura.

```xml
<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
  <rect x="64" y="80" width="512" height="200" rx="24" fill="#5b3bc3"/>
  <circle cx="320" cy="180" r="64" fill="#5fe9d6"/>
  <polygon points="308,150 308,210 350,180" fill="#141229"/>
</svg>
```

## Controles de entrada

`src/core/svg.ts` lee hasta 256 KiB con un decodificador UTF-8 estricto. El analizador usa una gramática reducida de etiquetas y atributos entrecomillados, exige cierres coincidentes y comprueba los atributos repetidos. Rechaza datos arbitrarios, entidades, declaraciones de tipo, instrucciones de procesamiento externas, espacios de nombres alternativos, referencias, enlaces, eventos, scripts y contenido activo. Cada elemento se reconstruye con identificadores autorizados, números convertidos, valores de enumeraciones y colores literales. El navegador recibe exclusivamente este nuevo documento como imagen temporal. El editor lo dibuja en un lienzo, produce un archivo PNG y revoca la URL temporal.

El límite es de 2048 píxeles por dimensión, ocho niveles de elementos y 256 elementos en total. Se admiten hasta 256 vértices por polígono o polilínea y 2048 en todo el documento. También se aplica el límite `ancho × alto × (elementos + vértices / 8) ≤ 134 217 728`. Estos límites reducen el coste de rasterizar dibujos de gran tamaño. No sustituyen una revisión de seguridad independiente.

## Comprobación

`tests/unit/svg.test.ts` valida reconstrucción, dimensiones, anidación y rechazo de atributos o contenido no permitidos. `node scripts/test-audio.mjs` también cubre la ruta de entrada de imágenes. En Chromium 143.0.7499.0 se confirmó un PNG de 96 × 64 con los colores previstos en el rectángulo y el círculo, y alfa cero en el fondo. Se rechazaron entradas con estilo, imagen anidada, referencia, atributo de evento y tamaño superior al límite. La guía [del motor de audio](AUDIO_ENGINE.md) explica los requisitos del ensayo de medios.

## Referencias

- W3C, [formas básicas en SVG](https://www.w3.org/TR/SVG2/shapes.html) y [modos de procesamiento](https://www.w3.org/TR/SVG2/conform.html).
- MDN, [SVG como imagen](https://developer.mozilla.org/en-US/docs/Web/SVG/Guides/SVG_as_an_image).
- OWASP, [recomendaciones de validación de archivos](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html).
