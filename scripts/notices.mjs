// Local-only, deterministic inventory. Run after npm ci. Uses the lockfile for
// optional/foreign-platform packages that are absent from this installation.
import fs from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const text = (file) => fs.readFileSync(file, 'utf8')
const { packages } = JSON.parse(text('package-lock.json'))
const app = packages['']
const out = 'public/licenses'
const sourceDir = join(out, 'mediabunny-src')
fs.mkdirSync(sourceDir, { recursive: true })
const html = (s) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const inventory = Object.entries(packages)
  .filter(([path]) => path)
  .map(([path, pkg]) => {
    const name = pkg.name ?? path.split('node_modules/').at(-1)
    const direct =
      path === 'node_modules/' + name && (name in app.dependencies || name in app.devDependencies)
    if (!pkg.version || !pkg.license || !pkg.resolved?.startsWith('https://registry.npmjs.org/'))
      throw new Error('Review license and origin of ' + path)
    return { name, path, direct, ...pkg }
  })
const browser = inventory.filter((row) => !row.dev)
const tools = inventory.filter((row) => row.dev)
const npmRow = ({ name, version, license, direct, optional, resolved }) =>
  '| [' +
  name +
  '](' +
  resolved +
  ') | ' +
  version +
  ' | ' +
  license +
  ' | ' +
  (direct ? 'Directa' : 'Transitiva') +
  (optional ? ' · opcional' : '') +
  ' |'
const npmTable = (rows) =>
  [
    '| Paquete y fuente npm | Versión | Licencia declarada | Dependencia |',
    '| --- | --- | --- | --- |',
    ...rows.map(npmRow),
  ].join('\n')
const bunny = browser.find((row) => row.name === 'mediabunny')
const wasm = browser.find((row) => row.name === '@ffmpeg/core')
const vite = tools.find((row) => row.name === 'vite')
if (bunny?.license !== 'MPL-2.0' || wasm?.version !== '0.12.10' || !vite)
  throw new Error('Review source distribution for this release')

// A portable, downloadable source archive including the complete unmodified
// TypeScript tree from npm. POSIX ustar with fixed mtimes, no shell utilities.
const parts = []
function tarEntry(name, payload) {
  if (!/^[a-zA-Z0-9._/-]+$/.test(name) || name.length > 99 || name.split('/').includes('..'))
    throw new Error('Unsupported tar path: ' + name)
  const h = Buffer.alloc(512)
  const octal = (offset, len, n) => h.write(n.toString(8).padStart(len - 1, '0') + '\0', offset, len, 'ascii')
  h.write(name, 0, 'ascii')
  octal(100, 8, 0o644)
  octal(108, 8, 0)
  octal(116, 8, 0)
  octal(124, 12, payload.length)
  octal(136, 12, 0)
  h.fill(32, 148, 156)
  h[156] = 48
  h.write('ustar\0' + '00', 257, 'ascii')
  octal(
    148,
    7,
    h.reduce((sum, b) => sum + b, 0),
  )
  parts.push(h, payload, Buffer.alloc((512 - (payload.length % 512)) % 512))
}
const sourceFiles = fs
  .readdirSync(join(bunny.path, 'src'), { recursive: true })
  .map((path) => 'src/' + path.replaceAll('\\', '/'))
if (!sourceFiles.includes('src/index.ts')) throw new Error('Incomplete Mediabunny source in npm package')
for (const name of ['README.md', 'LICENSE', 'package.json', ...sourceFiles.sort()]) {
  const origin = join(bunny.path, name)
  const status = fs.lstatSync(origin)
  if (status.isDirectory()) continue
  if (!status.isFile()) throw new Error('Unexpected source entry ' + name)
  tarEntry('mediabunny-' + bunny.version + '/' + name, fs.readFileSync(origin))
}
parts.push(Buffer.alloc(1024))
const archive = 'mediabunny-' + bunny.version + '.tar.gz'
fs.writeFileSync(join(sourceDir, archive), gzipSync(Buffer.concat(parts), { level: 9 }))
fs.copyFileSync(join(bunny.path, 'LICENSE'), join(sourceDir, 'LICENSE.txt'))

const full = [
  'Motion Studio ' + app.version + ' · Licencias y atribuciones / Licenses and attributions',
  'Mediabunny © 2026-present, Vanilagy and contributors. Mozilla Public License 2.0.',
  'Local source archive / Archivo de fuentes local: ./mediabunny-src/' + archive,
  'FFmpeg 5.1.4 © 2000–2023 the FFmpeg developers. @ffmpeg/core ' + wasm.version + ' · ' + wasm.license + '.',
  'Release sources / Fuentes de la edición publicada: ./ffmpeg/index.html',
  'Inter © 2016 The Inter Project Authors. IBM Plex Mono © 2017 IBM Corp. SIL Open Font License 1.1.',
  'Lucide © Lucide Contributors, with portions of Feather © Cole Bemis.',
  'The project license covers original application code. Each third-party component retains its own license.',
]
const divider = '\n' + '='.repeat(72) + '\n'
if (fs.existsSync('LICENSE')) full.push(divider + 'Motion Studio\n' + text('LICENSE'))
for (const item of [...browser, vite]) {
  const { name, path, version, license } = item
  if (name === '@ffmpeg/core') continue // Complete native license collection below
  const local = JSON.parse(text(join(path, 'package.json')))
  if (local.name !== name || local.version !== version) throw new Error('Install pinned dependency ' + path)
  const files = name.startsWith('@ffmpeg/')
    ? ['docs/licenses-ffmpeg/ffmpeg.wasm-v12.15.txt']
    : fs
        .readdirSync(path)
        .filter((f) => /^(licen[cs]e|notice|copying)(\.(md|txt))?$/i.test(f))
        .sort()
        .map((f) => join(path, f))
  if (!files.length) throw new Error('Missing license for ' + path)
  full.push(divider + name + ' ' + version + ' · ' + license)
  for (const file of files) full.push(text(file))
}
for (const file of fs.readdirSync('docs/licenses-ffmpeg').sort()) {
  if (file.endsWith('.txt')) full.push(divider + file + '\n' + text(join('docs/licenses-ffmpeg', file)))
}
fs.writeFileSync(join(out, 'third-party.txt'), full.join('\n') + '\n')

const notices =
  [
    '# Motion Studio · Licencias de terceros',
    'El código original, el logotipo, las ilustraciones, las plantillas y la pieza sintetizada de ejemplo se distribuyen con la licencia del proyecto. Las fuentes, los iconos y los componentes de terceros conservan sus licencias individuales.',
    '## Cómo obtener las licencias y las fuentes',
    'Tras instalar con `npm ci`, ejecuta `node scripts/notices.mjs`. La preparación del sitio genera `public/licenses/index.html` y `public/licenses/third-party.txt` con los avisos, licencias y atribuciones. La publicación incluye estos archivos bajo `licenses/`. El vínculo también está en los ajustes de la aplicación.',
    '- **Mediabunny ' +
      bunny.version +
      '** · © 2026-present, Vanilagy and contributors. Se entrega el árbol TypeScript original del [paquete exacto](' +
      bunny.resolved +
      ') bajo [MPL 2.0](https://www.mozilla.org/en-US/MPL/2.0/). El sitio contiene una copia descargable en `licenses/mediabunny-src/' +
      archive +
      '` y su licencia en `licenses/mediabunny-src/LICENSE.txt`.\n- **FFmpeg** · © 2000–2023 the FFmpeg developers. El núcleo WebAssembly incorpora bibliotecas adicionales. Consulta [licencias, fuentes y compilación](docs/FFMPEG-LICENSE.md). Antes de publicar el sitio, ejecuta `node scripts/ffmpeg-sources.mjs` después de la compilación para generar `dist/licenses/ffmpeg/`. Conserva este directorio al redistribuir la aplicación. El enlace de JavaScript de Jerome Wu usa MIT. El núcleo declara GPL-2.0-or-later.\n- **Tipografías** · Inter © 2016 The Inter Project Authors e IBM Plex Mono © 2017 IBM Corp. Se sirven localmente desde paquetes Fontsource bajo SIL Open Font License 1.1.\n- **Iconos** · Lucide © Lucide Contributors, ISC, con partes de Feather © Cole Bemis, MIT.\n- **Dexie** · Se incluyen la licencia Apache 2.0 y el aviso NOTICE del paquete.\n- **Vite** · Se incluye su archivo de licencias para los auxiliares que incorpora al paquete web.',
    '## Dependencias de la aplicación',
    'Inventario reproducible de `package-lock.json`. Las tablas enlazan los archivos npm exactos. Las declaraciones de tipos pueden aparecer en el grafo de ejecución sin aportar código al sitio. Los paquetes para arquitecturas opcionales se incluyen aunque la máquina de compilación no los instale.',
    npmTable(browser),
    '## Desarrollo, compilación y pruebas',
    npmTable(tools),
    'Las herramientas del sistema, navegadores y programas de inspección usados en pruebas no forman parte del sitio. Las obligaciones sobre patentes y distribución de códecs pueden variar según el uso y el territorio. Revisa los términos aplicables antes de redistribuir.',
  ].join('\n\n') + '\n'
fs.writeFileSync('THIRD_PARTY_NOTICES.md', notices)
const table = browser
  .map(
    (row) =>
      '<tr><td>' +
      html(row.name) +
      '</td><td>' +
      html(row.version) +
      '</td><td>' +
      html(row.license) +
      '</td></tr>',
  )
  .join('\n')
const page = [
  '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
  '<title>Motion Studio · Licencias / Licenses</title>',
  '<style>body{max-width:50rem;margin:5vw auto;padding:0 1.4rem;font:16px/1.6 system-ui;color:#20202b}h1{font-size:1.7rem;letter-spacing:-.025em}h2{font-size:1.15rem;margin-top:2rem}a{color:#5736ba;text-underline-offset:.18em}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:.5rem;border-bottom:1px solid #ddd;font-size:.9rem;overflow-wrap:anywhere}small{color:#555564}</style>',
  '<small>Motion Studio · ' + html(app.version) + '</small><h1>Licencias / Licenses</h1>',
  '<a href="./third-party.txt">Textos completos y atribuciones / Full terms and attributions</a>',
  '<h2>Mediabunny ' + html(bunny.version) + '</h2>',
  '<p>Fuente original bajo la licencia pública de Mozilla 2.0. <span lang="en">Original source under the Mozilla Public License 2.0.</span></p>',
  '<a href="./mediabunny-src/' +
    html(archive) +
    '" download>Descargar código fuente / Download source</a> · <a href="./mediabunny-src/LICENSE.txt">MPL 2.0</a>',
  '<h2>FFmpeg.wasm</h2><p>FFmpeg 5.1.4 · @ffmpeg/core ' + html(wasm.version) + ' · GPL-2.0-or-later</p>',
  '<a href="./ffmpeg/index.html">Fuentes y licencias de la versión publicada / Release sources and licenses</a>',
  '<h2>Dependencias / Dependencies</h2><table><thead><tr><th>Paquete / Package</th><th>Versión / Version</th><th>Licencia / License</th></tr></thead><tbody>',
  table,
  '</tbody></table><p><a href="../">Volver al editor / Back to editor</a></p></html>',
].join('\n')
fs.writeFileSync(join(out, 'index.html'), page)
console.log('Licenses:', browser.length, 'dependency entries and', tools.length, 'tool entries.')
