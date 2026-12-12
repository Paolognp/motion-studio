# Fuentes de FFmpeg.wasm y condiciones de distribución

Motion Studio emplea FFmpeg 5.1.4, © 2000–2023 the FFmpeg developers. El código de enlace JavaScript @ffmpeg/ffmpeg 0.12.15 está bajo MIT, © 2019 Jerome Wu. El paquete @ffmpeg/core 0.12.10 declara GPL-2.0-or-later. El binario compilado con --enable-gpl incorpora x264 y x265. Los avisos propios de cada biblioteca se conservan en las fuentes y en las copias de sus licencias. El término MIT del enlace JavaScript no se extiende al binario WebAssembly.

El producto estático incluye en licenses/ffmpeg/index.html las descargas individuales de 18 archivos de fuentes, las licencias y las instrucciones de compilación. El manifiesto sources.json fija sus revisiones y SHA-256. Conserve ese directorio junto al binario al redistribuir el sitio o una copia. Para una instalación local sin descargar los archivos de fuentes, los términos íntegros están en docs/licenses-ffmpeg/ del repositorio.

## Cómo preparar la publicación

1. Ejecute npm ci y npm run build. scripts/prepare.mjs comprueba los SHA-256 de ffmpeg-core.js y ffmpeg-core.wasm tomados sin cambios de la variante dist/esm.
2. Ejecute node scripts/ffmpeg-sources.mjs después de compilar. El paso de publicación descarga y verifica los archivos de scripts/ffmpeg-sources.json. Para reutilizar una copia local, defina FFMPEG_SOURCE_CACHE con la ruta al directorio sources/ ya descargado. Este proceso es independiente del editor y no accede a medios de usuarios.
3. Compruebe en dist/licenses/ffmpeg/index.html el acceso a fuentes y licencias. Al actualizar, verifique de nuevo la procedencia y las condiciones de cada componente. Si falla una huella, compare la revisión y su contenido antes de modificar el manifiesto.

## Recompilar el núcleo

El archivo ffmpeg.wasm-v12.15.tar.gz incluye los scripts, el enlace, las adaptaciones de las utilidades ffmpeg y ffprobe y la receta Docker original. La revisión 71aa99d37c02a7b4c435275ca9ef50e612f6efa1 declara @ffmpeg/core 0.12.10 y @ffmpeg/ffmpeg 0.12.15. Extraiga el archivo, entre en ffmpeg.wasm-12.15 y ejecute make prd con Make, Docker Buildx y acceso a los repositorios utilizados por Dockerfile. La variante de un hilo se genera en packages/core/dist/esm. El objetivo prd define FFMPEG_ST=yes y EXTRA_CFLAGS="-O3 -msimd128".

Conserve los archivos de fuentes aunque la receta consulte los repositorios originales. Para fijar la receta use los commits registrados en sources.json en lugar de ramas móviles. Por ejemplo, x264 emplea 4-cores y LAME usa master. El compilador es Emscripten 3.1.40 con SDL 2.24.2. La imagen y las herramientas de compilación se instalan por separado. Las fuentes de prueba externas del proyecto superior no se usan en este objetivo. Se cotejaron las versiones, las opciones de configuración y la receta. No se reprodujo el binario byte a byte.

Se incluyen FFmpeg, el enlace ffmpeg.wasm, x264, x265, libvpx, LAME, Ogg, Theora, Opus, Vorbis, zlib, libwebp, FreeType, FriBidi, HarfBuzz, libass, zimg y SDL. Las licencias de código abierto y su disponibilidad no resuelven por sí solas posibles obligaciones de patentes de códecs en cada territorio. Para distribución comercial, revise las condiciones aplicables a su uso. El software se suministra sin garantía conforme a sus licencias.

## Referencias del proveedor

- [Uso y variante ESM](https://ffmpegwasm.netlify.app/docs/getting-started/usage/)
- [Licencia del enlace y del núcleo](https://ffmpegwasm.netlify.app/docs/faq/)
- [Licencias de FFmpeg](https://ffmpeg.org/legal.html)
- [Código, receta y versiones del núcleo](https://github.com/ffmpegwasm/ffmpeg.wasm/tree/v12.15)
- [Puerto SDL del compilador](https://github.com/emscripten-core/emscripten/blob/3.1.40/tools/ports/sdl2.py)
- [GNU GPL v2](https://www.gnu.org/licenses/old-licenses/gpl-2.0.html)
