# Motion Studio · Licencias de terceros

El código original, el logotipo, las ilustraciones, las plantillas y la pieza sintetizada de ejemplo se distribuyen con la licencia del proyecto. Las fuentes, los iconos y los componentes de terceros conservan sus licencias individuales.

## Cómo obtener las licencias y las fuentes

Tras instalar con `npm ci`, ejecuta `node scripts/notices.mjs`. La preparación del sitio genera `public/licenses/index.html` y `public/licenses/third-party.txt` con los avisos, licencias y atribuciones. La publicación incluye estos archivos bajo `licenses/`. El vínculo también está en los ajustes de la aplicación.

- **Mediabunny 1.66.7** · © 2026-present, Vanilagy and contributors. Se entrega el árbol TypeScript original del [paquete exacto](https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.7.tgz) bajo [MPL 2.0](https://www.mozilla.org/en-US/MPL/2.0/). El sitio contiene una copia descargable en `licenses/mediabunny-src/mediabunny-1.66.7.tar.gz` y su licencia en `licenses/mediabunny-src/LICENSE.txt`.
- **FFmpeg** · © 2000–2023 the FFmpeg developers. El núcleo WebAssembly incorpora bibliotecas adicionales. Consulta [licencias, fuentes y compilación](docs/FFMPEG-LICENSE.md). Antes de publicar el sitio, ejecuta `node scripts/ffmpeg-sources.mjs` después de la compilación para generar `dist/licenses/ffmpeg/`. Conserva este directorio al redistribuir la aplicación. El enlace de JavaScript de Jerome Wu usa MIT. El núcleo declara GPL-2.0-or-later.
- **Tipografías** · Inter © 2016 The Inter Project Authors e IBM Plex Mono © 2017 IBM Corp. Se sirven localmente desde paquetes Fontsource bajo SIL Open Font License 1.1.
- **Iconos** · Lucide © Lucide Contributors, ISC, con partes de Feather © Cole Bemis, MIT.
- **Dexie** · Se incluyen la licencia Apache 2.0 y el aviso NOTICE del paquete.
- **Vite** · Se incluye su archivo de licencias para los auxiliares que incorpora al paquete web.

## Dependencias de la aplicación

Inventario reproducible de `package-lock.json`. Las tablas enlazan los archivos npm exactos. Las declaraciones de tipos pueden aparecer en el grafo de ejecución sin aportar código al sitio. Los paquetes para arquitecturas opcionales se incluyen aunque la máquina de compilación no los instale.

| Paquete y fuente npm | Versión | Licencia declarada | Dependencia |
| --- | --- | --- | --- |
| [@ffmpeg/core](https://registry.npmjs.org/@ffmpeg/core/-/core-0.12.10.tgz) | 0.12.10 | GPL-2.0-or-later | Directa |
| [@ffmpeg/ffmpeg](https://registry.npmjs.org/@ffmpeg/ffmpeg/-/ffmpeg-0.12.15.tgz) | 0.12.15 | MIT | Directa |
| [@ffmpeg/types](https://registry.npmjs.org/@ffmpeg/types/-/types-0.12.4.tgz) | 0.12.4 | MIT | Transitiva |
| [@fontsource-variable/inter](https://registry.npmjs.org/@fontsource-variable/inter/-/inter-5.2.8.tgz) | 5.2.8 | OFL-1.1 | Directa |
| [@fontsource/ibm-plex-mono](https://registry.npmjs.org/@fontsource/ibm-plex-mono/-/ibm-plex-mono-5.3.2.tgz) | 5.3.2 | OFL-1.1 | Directa |
| [@types/dom-mediacapture-transform](https://registry.npmjs.org/@types/dom-mediacapture-transform/-/dom-mediacapture-transform-0.1.12.tgz) | 0.1.12 | MIT | Transitiva |
| [@types/dom-webcodecs](https://registry.npmjs.org/@types/dom-webcodecs/-/dom-webcodecs-0.1.13.tgz) | 0.1.13 | MIT | Transitiva |
| [dexie](https://registry.npmjs.org/dexie/-/dexie-4.4.7.tgz) | 4.4.7 | Apache-2.0 | Directa |
| [lucide-react](https://registry.npmjs.org/lucide-react/-/lucide-react-0.562.0.tgz) | 0.562.0 | ISC | Directa |
| [mediabunny](https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.7.tgz) | 1.66.7 | MPL-2.0 | Directa |
| [react](https://registry.npmjs.org/react/-/react-19.3.1.tgz) | 19.3.1 | MIT | Directa |
| [react-dom](https://registry.npmjs.org/react-dom/-/react-dom-19.3.1.tgz) | 19.3.1 | MIT | Directa |
| [scheduler](https://registry.npmjs.org/scheduler/-/scheduler-0.28.0.tgz) | 0.28.0 | MIT | Transitiva |
| [zod](https://registry.npmjs.org/zod/-/zod-4.6.7.tgz) | 4.6.7 | MIT | Directa |

## Desarrollo, compilación y pruebas

| Paquete y fuente npm | Versión | Licencia declarada | Dependencia |
| --- | --- | --- | --- |
| [@babel/code-frame](https://registry.npmjs.org/@babel/code-frame/-/code-frame-7.29.17.tgz) | 7.29.17 | MIT | Transitiva |
| [@babel/compat-data](https://registry.npmjs.org/@babel/compat-data/-/compat-data-7.29.17.tgz) | 7.29.17 | MIT | Transitiva |
| [@babel/core](https://registry.npmjs.org/@babel/core/-/core-7.29.19.tgz) | 7.29.19 | MIT | Transitiva |
| [@babel/generator](https://registry.npmjs.org/@babel/generator/-/generator-7.29.19.tgz) | 7.29.19 | MIT | Transitiva |
| [@babel/helper-compilation-targets](https://registry.npmjs.org/@babel/helper-compilation-targets/-/helper-compilation-targets-7.29.17.tgz) | 7.29.17 | MIT | Transitiva |
| [@babel/helper-globals](https://registry.npmjs.org/@babel/helper-globals/-/helper-globals-7.29.17.tgz) | 7.29.17 | MIT | Transitiva |
| [@babel/helper-module-imports](https://registry.npmjs.org/@babel/helper-module-imports/-/helper-module-imports-7.29.17.tgz) | 7.29.17 | MIT | Transitiva |
| [@babel/helper-module-transforms](https://registry.npmjs.org/@babel/helper-module-transforms/-/helper-module-transforms-7.29.17.tgz) | 7.29.17 | MIT | Transitiva |
| [@babel/helper-plugin-utils](https://registry.npmjs.org/@babel/helper-plugin-utils/-/helper-plugin-utils-7.29.17.tgz) | 7.29.17 | MIT | Transitiva |
| [@babel/helper-string-parser](https://registry.npmjs.org/@babel/helper-string-parser/-/helper-string-parser-7.29.17.tgz) | 7.29.17 | MIT | Transitiva |
| [@babel/helper-validator-identifier](https://registry.npmjs.org/@babel/helper-validator-identifier/-/helper-validator-identifier-7.29.17.tgz) | 7.29.17 | MIT | Transitiva |
| [@babel/helper-validator-option](https://registry.npmjs.org/@babel/helper-validator-option/-/helper-validator-option-7.29.17.tgz) | 7.29.17 | MIT | Transitiva |
| [@babel/helpers](https://registry.npmjs.org/@babel/helpers/-/helpers-7.29.19.tgz) | 7.29.19 | MIT | Transitiva |
| [@babel/parser](https://registry.npmjs.org/@babel/parser/-/parser-7.29.19.tgz) | 7.29.19 | MIT | Transitiva |
| [@babel/plugin-transform-react-jsx-self](https://registry.npmjs.org/@babel/plugin-transform-react-jsx-self/-/plugin-transform-react-jsx-self-7.29.7.tgz) | 7.29.7 | MIT | Transitiva |
| [@babel/plugin-transform-react-jsx-source](https://registry.npmjs.org/@babel/plugin-transform-react-jsx-source/-/plugin-transform-react-jsx-source-7.29.7.tgz) | 7.29.7 | MIT | Transitiva |
| [@babel/template](https://registry.npmjs.org/@babel/template/-/template-7.29.17.tgz) | 7.29.17 | MIT | Transitiva |
| [@babel/traverse](https://registry.npmjs.org/@babel/traverse/-/traverse-7.29.18.tgz) | 7.29.18 | MIT | Transitiva |
| [@babel/types](https://registry.npmjs.org/@babel/types/-/types-7.29.18.tgz) | 7.29.18 | MIT | Transitiva |
| [@esbuild/aix-ppc64](https://registry.npmjs.org/@esbuild/aix-ppc64/-/aix-ppc64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/android-arm](https://registry.npmjs.org/@esbuild/android-arm/-/android-arm-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/android-arm64](https://registry.npmjs.org/@esbuild/android-arm64/-/android-arm64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/android-x64](https://registry.npmjs.org/@esbuild/android-x64/-/android-x64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/darwin-arm64](https://registry.npmjs.org/@esbuild/darwin-arm64/-/darwin-arm64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/darwin-x64](https://registry.npmjs.org/@esbuild/darwin-x64/-/darwin-x64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/freebsd-arm64](https://registry.npmjs.org/@esbuild/freebsd-arm64/-/freebsd-arm64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/freebsd-x64](https://registry.npmjs.org/@esbuild/freebsd-x64/-/freebsd-x64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/linux-arm](https://registry.npmjs.org/@esbuild/linux-arm/-/linux-arm-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/linux-arm64](https://registry.npmjs.org/@esbuild/linux-arm64/-/linux-arm64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/linux-ia32](https://registry.npmjs.org/@esbuild/linux-ia32/-/linux-ia32-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/linux-loong64](https://registry.npmjs.org/@esbuild/linux-loong64/-/linux-loong64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/linux-mips64el](https://registry.npmjs.org/@esbuild/linux-mips64el/-/linux-mips64el-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/linux-ppc64](https://registry.npmjs.org/@esbuild/linux-ppc64/-/linux-ppc64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/linux-riscv64](https://registry.npmjs.org/@esbuild/linux-riscv64/-/linux-riscv64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/linux-s390x](https://registry.npmjs.org/@esbuild/linux-s390x/-/linux-s390x-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/linux-x64](https://registry.npmjs.org/@esbuild/linux-x64/-/linux-x64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/netbsd-arm64](https://registry.npmjs.org/@esbuild/netbsd-arm64/-/netbsd-arm64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/netbsd-x64](https://registry.npmjs.org/@esbuild/netbsd-x64/-/netbsd-x64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/openbsd-arm64](https://registry.npmjs.org/@esbuild/openbsd-arm64/-/openbsd-arm64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/openbsd-x64](https://registry.npmjs.org/@esbuild/openbsd-x64/-/openbsd-x64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/openharmony-arm64](https://registry.npmjs.org/@esbuild/openharmony-arm64/-/openharmony-arm64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/sunos-x64](https://registry.npmjs.org/@esbuild/sunos-x64/-/sunos-x64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/win32-arm64](https://registry.npmjs.org/@esbuild/win32-arm64/-/win32-arm64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/win32-ia32](https://registry.npmjs.org/@esbuild/win32-ia32/-/win32-ia32-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@esbuild/win32-x64](https://registry.npmjs.org/@esbuild/win32-x64/-/win32-x64-0.28.2.tgz) | 0.28.2 | MIT | Transitiva · opcional |
| [@eslint-community/eslint-utils](https://registry.npmjs.org/@eslint-community/eslint-utils/-/eslint-utils-4.10.1.tgz) | 4.10.1 | MIT | Transitiva |
| [eslint-visitor-keys](https://registry.npmjs.org/eslint-visitor-keys/-/eslint-visitor-keys-3.4.3.tgz) | 3.4.3 | Apache-2.0 | Transitiva |
| [@eslint-community/regexpp](https://registry.npmjs.org/@eslint-community/regexpp/-/regexpp-4.12.4.tgz) | 4.12.4 | MIT | Transitiva |
| [@eslint/config-array](https://registry.npmjs.org/@eslint/config-array/-/config-array-0.21.2.tgz) | 0.21.2 | Apache-2.0 | Transitiva |
| [@eslint/config-helpers](https://registry.npmjs.org/@eslint/config-helpers/-/config-helpers-0.4.2.tgz) | 0.4.2 | Apache-2.0 | Transitiva |
| [@eslint/core](https://registry.npmjs.org/@eslint/core/-/core-0.17.0.tgz) | 0.17.0 | Apache-2.0 | Transitiva |
| [@eslint/eslintrc](https://registry.npmjs.org/@eslint/eslintrc/-/eslintrc-3.3.7.tgz) | 3.3.7 | MIT | Transitiva |
| [@eslint/js](https://registry.npmjs.org/@eslint/js/-/js-9.39.5.tgz) | 9.39.5 | MIT | Transitiva |
| [@eslint/object-schema](https://registry.npmjs.org/@eslint/object-schema/-/object-schema-2.1.7.tgz) | 2.1.7 | Apache-2.0 | Transitiva |
| [@eslint/plugin-kit](https://registry.npmjs.org/@eslint/plugin-kit/-/plugin-kit-0.4.1.tgz) | 0.4.1 | Apache-2.0 | Transitiva |
| [@humanfs/core](https://registry.npmjs.org/@humanfs/core/-/core-0.19.2.tgz) | 0.19.2 | Apache-2.0 | Transitiva |
| [@humanfs/node](https://registry.npmjs.org/@humanfs/node/-/node-0.16.8.tgz) | 0.16.8 | Apache-2.0 | Transitiva |
| [@humanfs/types](https://registry.npmjs.org/@humanfs/types/-/types-0.15.0.tgz) | 0.15.0 | Apache-2.0 | Transitiva |
| [@humanwhocodes/module-importer](https://registry.npmjs.org/@humanwhocodes/module-importer/-/module-importer-1.0.1.tgz) | 1.0.1 | Apache-2.0 | Transitiva |
| [@humanwhocodes/retry](https://registry.npmjs.org/@humanwhocodes/retry/-/retry-0.4.3.tgz) | 0.4.3 | Apache-2.0 | Transitiva |
| [@isaacs/nonrecursive-glob-match](https://registry.npmjs.org/@isaacs/nonrecursive-glob-match/-/nonrecursive-glob-match-1.1.0.tgz) | 1.1.0 | BlueOak-1.0.0 | Transitiva |
| [@jridgewell/gen-mapping](https://registry.npmjs.org/@jridgewell/gen-mapping/-/gen-mapping-0.3.13.tgz) | 0.3.13 | MIT | Transitiva |
| [@jridgewell/remapping](https://registry.npmjs.org/@jridgewell/remapping/-/remapping-2.3.5.tgz) | 2.3.5 | MIT | Transitiva |
| [@jridgewell/resolve-uri](https://registry.npmjs.org/@jridgewell/resolve-uri/-/resolve-uri-3.1.3.tgz) | 3.1.3 | MIT | Transitiva |
| [@jridgewell/sourcemap-codec](https://registry.npmjs.org/@jridgewell/sourcemap-codec/-/sourcemap-codec-1.6.0.tgz) | 1.6.0 | MIT | Transitiva |
| [@jridgewell/trace-mapping](https://registry.npmjs.org/@jridgewell/trace-mapping/-/trace-mapping-0.3.31.tgz) | 0.3.31 | MIT | Transitiva |
| [@playwright/test](https://registry.npmjs.org/@playwright/test/-/test-1.58.2.tgz) | 1.58.2 | Apache-2.0 | Directa |
| [@rolldown/pluginutils](https://registry.npmjs.org/@rolldown/pluginutils/-/pluginutils-1.0.0-rc.3.tgz) | 1.0.0-rc.3 | MIT | Transitiva |
| [@rollup/rollup-android-arm-eabi](https://registry.npmjs.org/@rollup/rollup-android-arm-eabi/-/rollup-android-arm-eabi-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-android-arm64](https://registry.npmjs.org/@rollup/rollup-android-arm64/-/rollup-android-arm64-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-android-x64](https://registry.npmjs.org/@rollup/rollup-android-x64/-/rollup-android-x64-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-darwin-arm64](https://registry.npmjs.org/@rollup/rollup-darwin-arm64/-/rollup-darwin-arm64-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-darwin-x64](https://registry.npmjs.org/@rollup/rollup-darwin-x64/-/rollup-darwin-x64-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-freebsd-arm64](https://registry.npmjs.org/@rollup/rollup-freebsd-arm64/-/rollup-freebsd-arm64-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-freebsd-x64](https://registry.npmjs.org/@rollup/rollup-freebsd-x64/-/rollup-freebsd-x64-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-linux-arm-gnueabihf](https://registry.npmjs.org/@rollup/rollup-linux-arm-gnueabihf/-/rollup-linux-arm-gnueabihf-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-linux-arm-musleabihf](https://registry.npmjs.org/@rollup/rollup-linux-arm-musleabihf/-/rollup-linux-arm-musleabihf-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-linux-arm64-gnu](https://registry.npmjs.org/@rollup/rollup-linux-arm64-gnu/-/rollup-linux-arm64-gnu-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-linux-arm64-musl](https://registry.npmjs.org/@rollup/rollup-linux-arm64-musl/-/rollup-linux-arm64-musl-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-linux-loong64-gnu](https://registry.npmjs.org/@rollup/rollup-linux-loong64-gnu/-/rollup-linux-loong64-gnu-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-linux-loong64-musl](https://registry.npmjs.org/@rollup/rollup-linux-loong64-musl/-/rollup-linux-loong64-musl-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-linux-ppc64-gnu](https://registry.npmjs.org/@rollup/rollup-linux-ppc64-gnu/-/rollup-linux-ppc64-gnu-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-linux-ppc64-musl](https://registry.npmjs.org/@rollup/rollup-linux-ppc64-musl/-/rollup-linux-ppc64-musl-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-linux-riscv64-gnu](https://registry.npmjs.org/@rollup/rollup-linux-riscv64-gnu/-/rollup-linux-riscv64-gnu-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-linux-riscv64-musl](https://registry.npmjs.org/@rollup/rollup-linux-riscv64-musl/-/rollup-linux-riscv64-musl-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-linux-s390x-gnu](https://registry.npmjs.org/@rollup/rollup-linux-s390x-gnu/-/rollup-linux-s390x-gnu-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-linux-x64-gnu](https://registry.npmjs.org/@rollup/rollup-linux-x64-gnu/-/rollup-linux-x64-gnu-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-linux-x64-musl](https://registry.npmjs.org/@rollup/rollup-linux-x64-musl/-/rollup-linux-x64-musl-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-openbsd-x64](https://registry.npmjs.org/@rollup/rollup-openbsd-x64/-/rollup-openbsd-x64-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-openharmony-arm64](https://registry.npmjs.org/@rollup/rollup-openharmony-arm64/-/rollup-openharmony-arm64-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-win32-arm64-msvc](https://registry.npmjs.org/@rollup/rollup-win32-arm64-msvc/-/rollup-win32-arm64-msvc-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-win32-ia32-msvc](https://registry.npmjs.org/@rollup/rollup-win32-ia32-msvc/-/rollup-win32-ia32-msvc-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-win32-x64-gnu](https://registry.npmjs.org/@rollup/rollup-win32-x64-gnu/-/rollup-win32-x64-gnu-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@rollup/rollup-win32-x64-msvc](https://registry.npmjs.org/@rollup/rollup-win32-x64-msvc/-/rollup-win32-x64-msvc-4.70.2.tgz) | 4.70.2 | MIT | Transitiva · opcional |
| [@standard-schema/spec](https://registry.npmjs.org/@standard-schema/spec/-/spec-1.1.0.tgz) | 1.1.0 | MIT | Transitiva |
| [@types/babel__core](https://registry.npmjs.org/@types/babel__core/-/babel__core-7.20.5.tgz) | 7.20.5 | MIT | Transitiva |
| [@types/babel__generator](https://registry.npmjs.org/@types/babel__generator/-/babel__generator-7.27.1.tgz) | 7.27.1 | MIT | Transitiva |
| [@types/babel__template](https://registry.npmjs.org/@types/babel__template/-/babel__template-7.4.4.tgz) | 7.4.4 | MIT | Transitiva |
| [@types/babel__traverse](https://registry.npmjs.org/@types/babel__traverse/-/babel__traverse-7.28.0.tgz) | 7.28.0 | MIT | Transitiva |
| [@types/chai](https://registry.npmjs.org/@types/chai/-/chai-5.2.3.tgz) | 5.2.3 | MIT | Transitiva |
| [@types/deep-eql](https://registry.npmjs.org/@types/deep-eql/-/deep-eql-4.0.2.tgz) | 4.0.2 | MIT | Transitiva |
| [@types/estree](https://registry.npmjs.org/@types/estree/-/estree-1.0.11.tgz) | 1.0.11 | MIT | Transitiva |
| [@types/json-schema](https://registry.npmjs.org/@types/json-schema/-/json-schema-7.0.15.tgz) | 7.0.15 | MIT | Transitiva |
| [@types/node](https://registry.npmjs.org/@types/node/-/node-24.19.5.tgz) | 24.19.5 | MIT | Directa |
| [@types/react](https://registry.npmjs.org/@types/react/-/react-19.3.3.tgz) | 19.3.3 | MIT | Directa |
| [@types/react-dom](https://registry.npmjs.org/@types/react-dom/-/react-dom-19.3.0.tgz) | 19.3.0 | MIT | Directa |
| [@typescript-eslint/eslint-plugin](https://registry.npmjs.org/@typescript-eslint/eslint-plugin/-/eslint-plugin-8.75.0.tgz) | 8.75.0 | MIT | Transitiva |
| [ignore](https://registry.npmjs.org/ignore/-/ignore-7.0.17.tgz) | 7.0.17 | MIT | Transitiva |
| [@typescript-eslint/parser](https://registry.npmjs.org/@typescript-eslint/parser/-/parser-8.75.0.tgz) | 8.75.0 | MIT | Transitiva |
| [@typescript-eslint/project-service](https://registry.npmjs.org/@typescript-eslint/project-service/-/project-service-8.75.0.tgz) | 8.75.0 | MIT | Transitiva |
| [@typescript-eslint/scope-manager](https://registry.npmjs.org/@typescript-eslint/scope-manager/-/scope-manager-8.75.0.tgz) | 8.75.0 | MIT | Transitiva |
| [@typescript-eslint/tsconfig-utils](https://registry.npmjs.org/@typescript-eslint/tsconfig-utils/-/tsconfig-utils-8.75.0.tgz) | 8.75.0 | MIT | Transitiva |
| [@typescript-eslint/type-utils](https://registry.npmjs.org/@typescript-eslint/type-utils/-/type-utils-8.75.0.tgz) | 8.75.0 | MIT | Transitiva |
| [@typescript-eslint/types](https://registry.npmjs.org/@typescript-eslint/types/-/types-8.75.0.tgz) | 8.75.0 | MIT | Transitiva |
| [@typescript-eslint/typescript-estree](https://registry.npmjs.org/@typescript-eslint/typescript-estree/-/typescript-estree-8.75.0.tgz) | 8.75.0 | MIT | Transitiva |
| [balanced-match](https://registry.npmjs.org/balanced-match/-/balanced-match-4.0.4.tgz) | 4.0.4 | MIT | Transitiva |
| [brace-expansion](https://registry.npmjs.org/brace-expansion/-/brace-expansion-5.1.4.tgz) | 5.1.4 | MIT | Transitiva |
| [minimatch](https://registry.npmjs.org/minimatch/-/minimatch-11.0.12.tgz) | 11.0.12 | BlueOak-1.0.0 | Transitiva |
| [semver](https://registry.npmjs.org/semver/-/semver-7.8.6.tgz) | 7.8.6 | ISC | Transitiva |
| [@typescript-eslint/utils](https://registry.npmjs.org/@typescript-eslint/utils/-/utils-8.75.0.tgz) | 8.75.0 | MIT | Transitiva |
| [@typescript-eslint/visitor-keys](https://registry.npmjs.org/@typescript-eslint/visitor-keys/-/visitor-keys-8.75.0.tgz) | 8.75.0 | MIT | Transitiva |
| [eslint-visitor-keys](https://registry.npmjs.org/eslint-visitor-keys/-/eslint-visitor-keys-5.0.1.tgz) | 5.0.1 | Apache-2.0 | Transitiva |
| [@vitejs/plugin-react](https://registry.npmjs.org/@vitejs/plugin-react/-/plugin-react-5.2.0.tgz) | 5.2.0 | MIT | Directa |
| [@vitest/expect](https://registry.npmjs.org/@vitest/expect/-/expect-4.1.12.tgz) | 4.1.12 | MIT | Transitiva |
| [@vitest/mocker](https://registry.npmjs.org/@vitest/mocker/-/mocker-4.1.12.tgz) | 4.1.12 | MIT | Transitiva |
| [@vitest/pretty-format](https://registry.npmjs.org/@vitest/pretty-format/-/pretty-format-4.1.12.tgz) | 4.1.12 | MIT | Transitiva |
| [@vitest/runner](https://registry.npmjs.org/@vitest/runner/-/runner-4.1.12.tgz) | 4.1.12 | MIT | Transitiva |
| [@vitest/snapshot](https://registry.npmjs.org/@vitest/snapshot/-/snapshot-4.1.12.tgz) | 4.1.12 | MIT | Transitiva |
| [@vitest/spy](https://registry.npmjs.org/@vitest/spy/-/spy-4.1.12.tgz) | 4.1.12 | MIT | Transitiva |
| [@vitest/utils](https://registry.npmjs.org/@vitest/utils/-/utils-4.1.12.tgz) | 4.1.12 | MIT | Transitiva |
| [acorn](https://registry.npmjs.org/acorn/-/acorn-8.19.2.tgz) | 8.19.2 | MIT | Transitiva |
| [acorn-jsx](https://registry.npmjs.org/acorn-jsx/-/acorn-jsx-5.3.2.tgz) | 5.3.2 | MIT | Transitiva |
| [ajv](https://registry.npmjs.org/ajv/-/ajv-6.15.0.tgz) | 6.15.0 | MIT | Transitiva |
| [ansi-styles](https://registry.npmjs.org/ansi-styles/-/ansi-styles-4.3.0.tgz) | 4.3.0 | MIT | Transitiva |
| [argparse](https://registry.npmjs.org/argparse/-/argparse-2.0.1.tgz) | 2.0.1 | Python-2.0 | Transitiva |
| [assertion-error](https://registry.npmjs.org/assertion-error/-/assertion-error-2.0.1.tgz) | 2.0.1 | MIT | Transitiva |
| [balanced-match](https://registry.npmjs.org/balanced-match/-/balanced-match-1.0.2.tgz) | 1.0.2 | MIT | Transitiva |
| [baseline-browser-mapping](https://registry.npmjs.org/baseline-browser-mapping/-/baseline-browser-mapping-2.11.44.tgz) | 2.11.44 | Apache-2.0 | Transitiva |
| [brace-expansion](https://registry.npmjs.org/brace-expansion/-/brace-expansion-1.1.22.tgz) | 1.1.22 | MIT | Transitiva |
| [browserslist](https://registry.npmjs.org/browserslist/-/browserslist-4.29.6.tgz) | 4.29.6 | MIT | Transitiva |
| [callsites](https://registry.npmjs.org/callsites/-/callsites-3.1.0.tgz) | 3.1.0 | MIT | Transitiva |
| [caniuse-lite](https://registry.npmjs.org/caniuse-lite/-/caniuse-lite-1.0.30001832.tgz) | 1.0.30001832 | CC-BY-4.0 | Transitiva |
| [chai](https://registry.npmjs.org/chai/-/chai-6.3.0.tgz) | 6.3.0 | MIT | Transitiva |
| [chalk](https://registry.npmjs.org/chalk/-/chalk-4.1.2.tgz) | 4.1.2 | MIT | Transitiva |
| [color-convert](https://registry.npmjs.org/color-convert/-/color-convert-2.0.1.tgz) | 2.0.1 | MIT | Transitiva |
| [color-name](https://registry.npmjs.org/color-name/-/color-name-1.1.4.tgz) | 1.1.4 | MIT | Transitiva |
| [concat-map](https://registry.npmjs.org/concat-map/-/concat-map-0.0.1.tgz) | 0.0.1 | MIT | Transitiva |
| [convert-source-map](https://registry.npmjs.org/convert-source-map/-/convert-source-map-2.0.0.tgz) | 2.0.0 | MIT | Transitiva |
| [cross-spawn](https://registry.npmjs.org/cross-spawn/-/cross-spawn-7.1.2.tgz) | 7.1.2 | MIT | Transitiva |
| [csstype](https://registry.npmjs.org/csstype/-/csstype-3.2.4.tgz) | 3.2.4 | MIT | Transitiva |
| [debug](https://registry.npmjs.org/debug/-/debug-4.4.3.tgz) | 4.4.3 | MIT | Transitiva |
| [deep-is](https://registry.npmjs.org/deep-is/-/deep-is-0.1.4.tgz) | 0.1.4 | MIT | Transitiva |
| [electron-to-chromium](https://registry.npmjs.org/electron-to-chromium/-/electron-to-chromium-1.5.506.tgz) | 1.5.506 | ISC | Transitiva |
| [es-module-lexer](https://registry.npmjs.org/es-module-lexer/-/es-module-lexer-2.3.2.tgz) | 2.3.2 | MIT | Transitiva |
| [esbuild](https://registry.npmjs.org/esbuild/-/esbuild-0.28.2.tgz) | 0.28.2 | MIT | Transitiva |
| [escalade](https://registry.npmjs.org/escalade/-/escalade-3.2.0.tgz) | 3.2.0 | MIT | Transitiva |
| [escape-string-regexp](https://registry.npmjs.org/escape-string-regexp/-/escape-string-regexp-4.0.0.tgz) | 4.0.0 | MIT | Transitiva |
| [eslint](https://registry.npmjs.org/eslint/-/eslint-9.39.5.tgz) | 9.39.5 | MIT | Directa |
| [eslint-scope](https://registry.npmjs.org/eslint-scope/-/eslint-scope-8.4.0.tgz) | 8.4.0 | BSD-2-Clause | Transitiva |
| [eslint-visitor-keys](https://registry.npmjs.org/eslint-visitor-keys/-/eslint-visitor-keys-4.2.1.tgz) | 4.2.1 | Apache-2.0 | Transitiva |
| [espree](https://registry.npmjs.org/espree/-/espree-10.4.0.tgz) | 10.4.0 | BSD-2-Clause | Transitiva |
| [esquery](https://registry.npmjs.org/esquery/-/esquery-1.7.0.tgz) | 1.7.0 | BSD-3-Clause | Transitiva |
| [esrecurse](https://registry.npmjs.org/esrecurse/-/esrecurse-4.3.0.tgz) | 4.3.0 | BSD-2-Clause | Transitiva |
| [estraverse](https://registry.npmjs.org/estraverse/-/estraverse-5.3.0.tgz) | 5.3.0 | BSD-2-Clause | Transitiva |
| [estree-walker](https://registry.npmjs.org/estree-walker/-/estree-walker-3.0.3.tgz) | 3.0.3 | MIT | Transitiva |
| [esutils](https://registry.npmjs.org/esutils/-/esutils-2.0.3.tgz) | 2.0.3 | BSD-2-Clause | Transitiva |
| [expect-type](https://registry.npmjs.org/expect-type/-/expect-type-1.4.0.tgz) | 1.4.0 | Apache-2.0 | Transitiva |
| [fast-deep-equal](https://registry.npmjs.org/fast-deep-equal/-/fast-deep-equal-3.1.3.tgz) | 3.1.3 | MIT | Transitiva |
| [fast-json-stable-stringify](https://registry.npmjs.org/fast-json-stable-stringify/-/fast-json-stable-stringify-2.1.0.tgz) | 2.1.0 | MIT | Transitiva |
| [fast-levenshtein](https://registry.npmjs.org/fast-levenshtein/-/fast-levenshtein-2.0.6.tgz) | 2.0.6 | MIT | Transitiva |
| [fdir](https://registry.npmjs.org/fdir/-/fdir-6.5.0.tgz) | 6.5.0 | MIT | Transitiva |
| [file-entry-cache](https://registry.npmjs.org/file-entry-cache/-/file-entry-cache-8.0.0.tgz) | 8.0.0 | MIT | Transitiva |
| [find-up](https://registry.npmjs.org/find-up/-/find-up-5.0.0.tgz) | 5.0.0 | MIT | Transitiva |
| [flat-cache](https://registry.npmjs.org/flat-cache/-/flat-cache-4.0.1.tgz) | 4.0.1 | MIT | Transitiva |
| [flatted](https://registry.npmjs.org/flatted/-/flatted-3.6.1.tgz) | 3.6.1 | ISC | Transitiva |
| [fsevents](https://registry.npmjs.org/fsevents/-/fsevents-2.3.2.tgz) | 2.3.2 | MIT | Transitiva · opcional |
| [gensync](https://registry.npmjs.org/gensync/-/gensync-1.0.0-beta.2.tgz) | 1.0.0-beta.2 | MIT | Transitiva |
| [glob-parent](https://registry.npmjs.org/glob-parent/-/glob-parent-6.0.2.tgz) | 6.0.2 | ISC | Transitiva |
| [globals](https://registry.npmjs.org/globals/-/globals-14.0.0.tgz) | 14.0.0 | MIT | Transitiva |
| [has-flag](https://registry.npmjs.org/has-flag/-/has-flag-4.0.0.tgz) | 4.0.0 | MIT | Transitiva |
| [ignore](https://registry.npmjs.org/ignore/-/ignore-5.3.2.tgz) | 5.3.2 | MIT | Transitiva |
| [import-fresh](https://registry.npmjs.org/import-fresh/-/import-fresh-3.3.1.tgz) | 3.3.1 | MIT | Transitiva |
| [imurmurhash](https://registry.npmjs.org/imurmurhash/-/imurmurhash-0.1.4.tgz) | 0.1.4 | MIT | Transitiva |
| [is-extglob](https://registry.npmjs.org/is-extglob/-/is-extglob-2.1.1.tgz) | 2.1.1 | MIT | Transitiva |
| [is-glob](https://registry.npmjs.org/is-glob/-/is-glob-4.0.3.tgz) | 4.0.3 | MIT | Transitiva |
| [isexe](https://registry.npmjs.org/isexe/-/isexe-2.0.0.tgz) | 2.0.0 | ISC | Transitiva |
| [js-tokens](https://registry.npmjs.org/js-tokens/-/js-tokens-4.0.0.tgz) | 4.0.0 | MIT | Transitiva |
| [js-yaml](https://registry.npmjs.org/js-yaml/-/js-yaml-4.3.3.tgz) | 4.3.3 | MIT | Transitiva |
| [jsesc](https://registry.npmjs.org/jsesc/-/jsesc-3.1.0.tgz) | 3.1.0 | MIT | Transitiva |
| [json-buffer](https://registry.npmjs.org/json-buffer/-/json-buffer-3.0.1.tgz) | 3.0.1 | MIT | Transitiva |
| [json-schema-traverse](https://registry.npmjs.org/json-schema-traverse/-/json-schema-traverse-0.4.1.tgz) | 0.4.1 | MIT | Transitiva |
| [json-stable-stringify-without-jsonify](https://registry.npmjs.org/json-stable-stringify-without-jsonify/-/json-stable-stringify-without-jsonify-1.0.1.tgz) | 1.0.1 | MIT | Transitiva |
| [json5](https://registry.npmjs.org/json5/-/json5-2.2.3.tgz) | 2.2.3 | MIT | Transitiva |
| [keyv](https://registry.npmjs.org/keyv/-/keyv-4.5.4.tgz) | 4.5.4 | MIT | Transitiva |
| [levn](https://registry.npmjs.org/levn/-/levn-0.4.1.tgz) | 0.4.1 | MIT | Transitiva |
| [locate-path](https://registry.npmjs.org/locate-path/-/locate-path-6.0.0.tgz) | 6.0.0 | MIT | Transitiva |
| [lodash.merge](https://registry.npmjs.org/lodash.merge/-/lodash.merge-4.6.2.tgz) | 4.6.2 | MIT | Transitiva |
| [lru-cache](https://registry.npmjs.org/lru-cache/-/lru-cache-5.1.1.tgz) | 5.1.1 | ISC | Transitiva |
| [magic-string](https://registry.npmjs.org/magic-string/-/magic-string-0.30.21.tgz) | 0.30.21 | MIT | Transitiva |
| [minimatch](https://registry.npmjs.org/minimatch/-/minimatch-3.1.5.tgz) | 3.1.5 | ISC | Transitiva |
| [ms](https://registry.npmjs.org/ms/-/ms-2.1.3.tgz) | 2.1.3 | MIT | Transitiva |
| [nanoid](https://registry.npmjs.org/nanoid/-/nanoid-3.3.20.tgz) | 3.3.20 | MIT | Transitiva |
| [natural-compare](https://registry.npmjs.org/natural-compare/-/natural-compare-1.4.0.tgz) | 1.4.0 | MIT | Transitiva |
| [node-releases](https://registry.npmjs.org/node-releases/-/node-releases-2.0.69.tgz) | 2.0.69 | MIT | Transitiva |
| [obug](https://registry.npmjs.org/obug/-/obug-2.2.1.tgz) | 2.2.1 | MIT | Transitiva |
| [optionator](https://registry.npmjs.org/optionator/-/optionator-0.9.4.tgz) | 0.9.4 | MIT | Transitiva |
| [p-limit](https://registry.npmjs.org/p-limit/-/p-limit-3.1.0.tgz) | 3.1.0 | MIT | Transitiva |
| [p-locate](https://registry.npmjs.org/p-locate/-/p-locate-5.0.0.tgz) | 5.0.0 | MIT | Transitiva |
| [parent-module](https://registry.npmjs.org/parent-module/-/parent-module-1.0.1.tgz) | 1.0.1 | MIT | Transitiva |
| [path-exists](https://registry.npmjs.org/path-exists/-/path-exists-4.0.0.tgz) | 4.0.0 | MIT | Transitiva |
| [path-key](https://registry.npmjs.org/path-key/-/path-key-3.1.1.tgz) | 3.1.1 | MIT | Transitiva |
| [pathe](https://registry.npmjs.org/pathe/-/pathe-2.0.3.tgz) | 2.0.3 | MIT | Transitiva |
| [picocolors](https://registry.npmjs.org/picocolors/-/picocolors-1.1.1.tgz) | 1.1.1 | ISC | Transitiva |
| [picomatch](https://registry.npmjs.org/picomatch/-/picomatch-4.0.7.tgz) | 4.0.7 | MIT | Transitiva |
| [playwright](https://registry.npmjs.org/playwright/-/playwright-1.58.2.tgz) | 1.58.2 | Apache-2.0 | Transitiva |
| [playwright-core](https://registry.npmjs.org/playwright-core/-/playwright-core-1.58.2.tgz) | 1.58.2 | Apache-2.0 | Transitiva |
| [postcss](https://registry.npmjs.org/postcss/-/postcss-8.5.35.tgz) | 8.5.35 | MIT | Transitiva |
| [prelude-ls](https://registry.npmjs.org/prelude-ls/-/prelude-ls-1.2.1.tgz) | 1.2.1 | MIT | Transitiva |
| [prettier](https://registry.npmjs.org/prettier/-/prettier-3.10.2.tgz) | 3.10.2 | MIT | Directa |
| [punycode](https://registry.npmjs.org/punycode/-/punycode-2.3.1.tgz) | 2.3.1 | MIT | Transitiva |
| [react-refresh](https://registry.npmjs.org/react-refresh/-/react-refresh-0.18.0.tgz) | 0.18.0 | MIT | Transitiva |
| [resolve-from](https://registry.npmjs.org/resolve-from/-/resolve-from-4.0.0.tgz) | 4.0.0 | MIT | Transitiva |
| [rollup](https://registry.npmjs.org/rollup/-/rollup-4.70.2.tgz) | 4.70.2 | MIT | Transitiva |
| [semver](https://registry.npmjs.org/semver/-/semver-6.3.2.tgz) | 6.3.2 | ISC | Transitiva |
| [shebang-command](https://registry.npmjs.org/shebang-command/-/shebang-command-2.0.0.tgz) | 2.0.0 | MIT | Transitiva |
| [shebang-regex](https://registry.npmjs.org/shebang-regex/-/shebang-regex-3.0.0.tgz) | 3.0.0 | MIT | Transitiva |
| [siginfo](https://registry.npmjs.org/siginfo/-/siginfo-2.0.0.tgz) | 2.0.0 | ISC | Transitiva |
| [source-map-js](https://registry.npmjs.org/source-map-js/-/source-map-js-1.3.0.tgz) | 1.3.0 | BSD-3-Clause | Transitiva |
| [stackback](https://registry.npmjs.org/stackback/-/stackback-0.0.2.tgz) | 0.0.2 | MIT | Transitiva |
| [std-env](https://registry.npmjs.org/std-env/-/std-env-4.3.0.tgz) | 4.3.0 | MIT | Transitiva |
| [strip-json-comments](https://registry.npmjs.org/strip-json-comments/-/strip-json-comments-3.1.1.tgz) | 3.1.1 | MIT | Transitiva |
| [supports-color](https://registry.npmjs.org/supports-color/-/supports-color-7.2.0.tgz) | 7.2.0 | MIT | Transitiva |
| [tinybench](https://registry.npmjs.org/tinybench/-/tinybench-2.9.0.tgz) | 2.9.0 | MIT | Transitiva |
| [tinyexec](https://registry.npmjs.org/tinyexec/-/tinyexec-1.5.1.tgz) | 1.5.1 | MIT | Transitiva |
| [tinyglobby](https://registry.npmjs.org/tinyglobby/-/tinyglobby-0.2.17.tgz) | 0.2.17 | MIT | Transitiva |
| [tinyrainbow](https://registry.npmjs.org/tinyrainbow/-/tinyrainbow-3.2.1.tgz) | 3.2.1 | MIT | Transitiva |
| [ts-api-utils](https://registry.npmjs.org/ts-api-utils/-/ts-api-utils-2.5.0.tgz) | 2.5.0 | MIT | Transitiva |
| [type-check](https://registry.npmjs.org/type-check/-/type-check-0.4.0.tgz) | 0.4.0 | MIT | Transitiva |
| [typescript](https://registry.npmjs.org/typescript/-/typescript-5.9.3.tgz) | 5.9.3 | Apache-2.0 | Directa |
| [typescript-eslint](https://registry.npmjs.org/typescript-eslint/-/typescript-eslint-8.75.0.tgz) | 8.75.0 | MIT | Directa |
| [undici-types](https://registry.npmjs.org/undici-types/-/undici-types-7.24.6.tgz) | 7.24.6 | MIT | Transitiva |
| [update-browserslist-db](https://registry.npmjs.org/update-browserslist-db/-/update-browserslist-db-1.4.0.tgz) | 1.4.0 | MIT | Transitiva |
| [uri-js](https://registry.npmjs.org/uri-js/-/uri-js-4.4.1.tgz) | 4.4.1 | BSD-2-Clause | Transitiva |
| [vite](https://registry.npmjs.org/vite/-/vite-7.3.8.tgz) | 7.3.8 | MIT | Directa |
| [fsevents](https://registry.npmjs.org/fsevents/-/fsevents-2.3.3.tgz) | 2.3.3 | MIT | Transitiva · opcional |
| [vitest](https://registry.npmjs.org/vitest/-/vitest-4.1.12.tgz) | 4.1.12 | MIT | Directa |
| [which](https://registry.npmjs.org/which/-/which-2.0.2.tgz) | 2.0.2 | ISC | Transitiva |
| [why-is-node-running](https://registry.npmjs.org/why-is-node-running/-/why-is-node-running-2.3.0.tgz) | 2.3.0 | MIT | Transitiva |
| [word-wrap](https://registry.npmjs.org/word-wrap/-/word-wrap-1.2.5.tgz) | 1.2.5 | MIT | Transitiva |
| [yallist](https://registry.npmjs.org/yallist/-/yallist-3.1.1.tgz) | 3.1.1 | ISC | Transitiva |
| [yocto-queue](https://registry.npmjs.org/yocto-queue/-/yocto-queue-0.1.0.tgz) | 0.1.0 | MIT | Transitiva |

Las herramientas del sistema, navegadores y programas de inspección usados en pruebas no forman parte del sitio. Las obligaciones sobre patentes y distribución de códecs pueden variar según el uso y el territorio. Revisa los términos aplicables antes de redistribuir.
