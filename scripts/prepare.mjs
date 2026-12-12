import fs from 'node:fs'
import { createHash } from 'node:crypto'
const hashes = {
  js: '67a48f11645f85439f3fde4f2119042c16b374b910206b7a7a24f342e28dcae3',
  wasm: '9f57947a5bd530d8f00c5b3f2cb2a3492faa7e5d823315342d6a8656d0a6b7b7',
}
fs.mkdirSync('public/wasm', { recursive: true })
for (const [ext, sum] of Object.entries(hashes)) {
  const name = 'ffmpeg-core.' + ext,
    input = 'node_modules/@ffmpeg/core/dist/esm/' + name
  if (createHash('sha256').update(fs.readFileSync(input)).digest('hex') !== sum)
    throw new Error('FFmpeg integrity: ' + ext)
  fs.copyFileSync(input, 'public/wasm/' + name)
}
import './notices.mjs'
