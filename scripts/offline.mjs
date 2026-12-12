import fs from 'node:fs'
import { createHash } from 'node:crypto'
const all = fs
  .readdirSync('dist', { recursive: true })
  .filter(
    (f) =>
      f !== 'sw.js' &&
      fs.statSync('dist/' + f).isFile() &&
      /\.(html|js|css|woff2|svg|png|webmanifest|wasm)$/.test(f),
  )
  .map((f) => f.replaceAll('\\', '/'))
const hash = createHash('sha256')
for (const file of all) hash.update(fs.readFileSync('dist/' + file))
const template = fs.readFileSync('scripts/sw.js', 'utf8')
fs.writeFileSync(
  'dist/sw.js',
  template
    .replace('__VERSION__', hash.update(template).digest('hex').slice(0, 15))
    .replace('__FILES__', JSON.stringify(all)),
)
