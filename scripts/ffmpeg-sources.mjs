// Publication step. Nothing here runs in the editor. Fail closed on changed
// archives. For an offline build, point FFMPEG_SOURCE_CACHE at sources/.
import { createHash } from 'node:crypto'
import { mkdir, cp, readFile, writeFile, copyFile } from 'node:fs/promises'
import { join } from 'node:path'

const base = 'dist/licenses/ffmpeg'
const cache = process.env.FFMPEG_SOURCE_CACHE
const manifest = 'scripts/ffmpeg-sources.json'
const sources = JSON.parse(await readFile(manifest, 'utf8'))
await mkdir(join(base, 'sources'), { recursive: true })
await cp('docs/licenses-ffmpeg', base, { recursive: true })
await copyFile(manifest, join(base, 'sources.json'))
await copyFile('docs/FFMPEG-LICENSE.md', join(base, 'README.txt'))
async function save({ name, url, sha256 }) {
  let data
  if (cache) data = await readFile(join(cache, name))
  else {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const r = await fetch(url, { signal: AbortSignal.timeout(120000) })
        if (!r.ok) throw new Error(name + ' · HTTP ' + r.status)
        data = Buffer.from(await r.arrayBuffer())
        break
      } catch (e) {
        if (attempt === 3) throw e
        await new Promise((resolve) => setTimeout(resolve, attempt * 2000))
      }
    }
  }
  if (createHash('sha256').update(data).digest('hex') !== sha256) throw new Error('SHA-256 · ' + name)
  await writeFile(join(base, 'sources', name), data)
  console.log('OK', name)
}
for (let i = 0; i < sources.length; i += 3) await Promise.all(sources.slice(i, i + 3).map(save))
const items = sources
  .map(({ name, commit }) => {
    const title = name.replace('.tar.gz', '')
    return (
      '<li><a download href="sources/' +
      name +
      '">' +
      title +
      '</a> · <a href="' +
      title +
      '.txt">Licencia / License</a> · <code>' +
      commit.slice(0, 12) +
      '</code></li>'
    )
  })
  .join('\n')
await writeFile(
  join(base, 'index.html'),
  `<!DOCTYPE html>
<html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Motion Studio · FFmpeg</title>
<style>body{max-width:52rem;margin:5vw auto;padding:0 1rem;font:16px/1.8 system-ui;color:#1c1b22}a{color:#4931ab}code{color:#4a5162}</style>
<h1>Motion Studio · FFmpeg</h1>
<p>FFmpeg 5.1.4 · GPL-2.0-or-later · @ffmpeg/core 0.12.10 · © 2000–2023 the FFmpeg developers</p>
<p>Fuentes y licencias de la compilación WebAssembly. Cada archivo se descarga por separado.</p>
<p lang="en">WebAssembly source code, build scripts and licenses. Select individual archives below.</p>
<p><a href="README.txt">Compilación / Build</a> · <a href="sources.json">SHA-256</a> · <a href="Emscripten.txt">Emscripten 3.1.40</a></p>
<ul>${items}</ul></html>`,
)
