// Optional integration test. Requires installed ffmpeg, ffprobe & Playwright Chromium.
// It does not use any user's media. Uses the dev server only on loopback.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { strict as assert } from 'node:assert'

const root = mkdtempSync(join(tmpdir(), 'motion-ffmpeg-'))
const server = await createServer({
  server: { hmr: false, host: '127.0.0.1', port: 5379 },
  plugins: [
    {
      name: 'motion-test',
      configureServer(s) {
        s.middlewares.use('/ffmpeg-test.html', (_, res) => {
          res.setHeader('Content-Type', 'text/html')
          res.end(
            '<!doctype html><meta charset="utf-8"><title>Motion · worker test</title><input multiple type="file">',
          )
        })
      },
    },
  ],
})
let browser
try {
  const original = join(root, 'in.mp4')
  const silent = join(root, 'noaudio.mp4')
  const wav = join(root, 'in.wav')
  const vp8 = join(root, 'in.webm')
  const mono = join(root, 'mono.wav')
  function make(...args) {
    execFileSync('ffmpeg', ['-v', 'error', ...args])
  }
  make(
    '-f',
    'lavfi',
    '-i',
    'testsrc2=s=320x180:r=24:d=1',
    '-f',
    'lavfi',
    '-i',
    'sine=f=520:d=1',
    '-c:v',
    'libx264',
    '-threads',
    '1',
    '-c:a',
    'aac',
    '-ac',
    '2',
    original,
  )
  make('-i', original, '-an', '-c:v', 'copy', silent)
  make('-i', original, '-vn', wav)
  make(
    '-i',
    original,
    '-c:v',
    'libvpx',
    '-deadline',
    'realtime',
    '-cpu-used',
    '6',
    '-threads',
    '2',
    '-c:a',
    'libopus',
    vp8,
  )
  make('-i', original, '-vn', '-ac', '1', mono)
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    headless: true,
    args: ['--no-sandbox'],
  })
  const page = await browser.newPage()
  page.on('pageerror', (err) => console.error(err))
  page.on('request', (r) => assert.equal(new URL(r.url()).hostname, '127.0.0.1'))
  await page.goto(server.resolvedUrls.local[0] + 'ffmpeg-test.html')
  await page.locator('input').setInputFiles([original, silent, wav, vp8, mono])
  const caps = await page.evaluate(async () => {
    const { FFmpeg } = await import('/node_modules/@ffmpeg/ffmpeg/dist/esm/index.js')
    const f = new FFmpeg()
    const lines = []
    f.on('log', ({ message }) => lines.push(message))
    try {
      await f.load({
        coreURL: new URL('wasm/ffmpeg-core.js', document.baseURI).href,
        wasmURL: new URL('wasm/ffmpeg-core.wasm', document.baseURI).href,
      })
      for (const key of ['version', 'encoders', 'decoders', 'muxers', 'filters'])
        await f.exec(['-hide_banner', '-' + key])
      return lines
    } finally {
      f.terminate()
    }
  })
  console.log(caps.slice(0, 3).join('\n'))
  const needed = [
    'libx264',
    'libmp3lame',
    'libvpx',
    'libopus',
    'libvorbis',
    'aac',
    'png',
    'gif',
    'palettegen',
    'paletteuse',
    'h264',
    'mov',
    'webm',
    'concat',
    'scale',
    'pad',
    'fps',
    'settb',
    'anullsrc',
    'apad',
    'atrim',
    'aformat',
    'setpts',
    'asetpts',
    'trim',
    'mjpeg',
    'pcm_s16le',
    'flac',
  ]
  for (const cap of needed)
    assert.ok(
      caps.some((line) => line.split(/\s+/).includes(cap)),
      cap,
    )
  console.log('Confirmed', needed.join(' '))
  const matrix = [
    ['convert', 'mp4', [3], 1],
    ['convert', 'webm', [0], 1],
    ['compress', 'mp4', [0], 1],
    ['extract', 'mp3', [0], 1],
    ['audio', 'wav', [2], 1],
    ['audio', 'ogg', [2], 1],
    ['audio', 'ogg', [4], 1],
    ['audio', 'flac', [2], 1],
    ['trim', 'mp4', [0], 0.5, { start: 0.25, duration: 0.5 }],
    ['concat', 'mp4', [0, 1], 2, { width: 320, height: 180 }],
    ['concat', 'webm', [0, 0], 2, { width: 320, height: 180 }],
    ['gif', 'gif', [0], 1, { fps: 10, width: 160 }],
    ['gif', 'gif', [3], 0.5, { fps: 10, width: 160, start: 0.1, duration: 0.5 }],
    ['frame', 'png', [0], 0, { start: 0.25 }],
    ['thumb', 'jpg', [0], 0, { width: 160 }],
    ['resize', 'mp4', [0], 1, { width: 320, height: 240 }],
    ['aspect', 'webm', [0], 1, { width: 180, height: 320 }],
    ['mute', 'mp4', [0], 1],
    ['combine', 'mp4', [1, 2], 1],
    ['mux', 'mp4', [1, 2], 1],
    ['proxy', 'webm', [0], 1, { height: 90 }],
  ]
  let errors = 0
  for (const [op, format, idx, seconds, extras] of matrix) {
    const config = { op, format, ...extras }
    console.log('testing', op, format)
    const stamp = performance.now()
    try {
      const data = await page.evaluate(
        async ({ config, idx }) => {
          const { runTool } = await import('/src/core/ffmpeg.ts')
          const { blob } = await runTool(
            idx.map((i) => document.querySelector('input').files[i]),
            { ...config, signal: AbortSignal.timeout(22000) },
          )
          return new Promise((resolve, reject) => {
            const reader = new FileReader()
            reader.onload = () => resolve(String(reader.result).split(',')[1])
            reader.onerror = reject
            reader.readAsDataURL(blob)
          })
        },
        { config, idx },
      )
      const output = join(root, op + '.' + format)
      writeFileSync(output, Buffer.from(data, 'base64'))
      const result = JSON.parse(
        execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', output], {
          encoding: 'utf8',
        }),
      )
      const v = result.streams.find((s) => s.codec_type === 'video')
      const a = result.streams.find((s) => s.codec_type === 'audio')
      const duration = Number(result.format.duration)
      const codecs = {
        mp4: 'h264',
        webm: 'vp8',
        gif: 'gif',
        png: 'png',
        jpg: 'mjpeg',
        mp3: 'mp3',
        wav: 'pcm_s16le',
        ogg: 'vorbis',
        flac: 'flac',
      }
      assert.equal((v ?? a).codec_name, codecs[format])
      if (seconds) assert.ok(Math.abs(duration - seconds) < 0.12, 'duration ' + duration)
      assert.equal(!!a, !['thumb', 'frame', 'proxy', 'mute', 'gif'].includes(op))
      if (extras?.width) assert.equal(v.width, extras.width)
      if (extras?.height) assert.equal(v.height, extras.height)
      make('-xerror', '-i', output, '-f', 'null', '-')
      console.log(
        op,
        format,
        result.streams.map((s) => s.codec_name).join('/'),
        duration || 'image',
        Buffer.from(data, 'base64').length + ' B',
        Math.round(performance.now() - stamp) + ' ms',
      )
    } catch (e) {
      console.error(op, format, e)
      errors++
    }
  }
  const rejected = await page.evaluate(async () => {
    const { runTool } = await import('/src/core/ffmpeg.ts')
    const c = new AbortController(),
      file = document.querySelector('input').files[0]
    const r = runTool([file], { format: 'webm', op: 'convert', signal: c.signal }).catch((e) => e.name)
    setTimeout(() => c.abort(), 55)
    const abort = await r
    const corrupt = await runTool([new Blob(['Invalid media'])], { format: 'mp4', op: 'convert' }).then(
      () => false,
      () => true,
    )
    return { abort, corrupt }
  })
  assert.deepEqual(rejected, { abort: 'AbortError', corrupt: true })
  console.log('Abort and corrupt rejection OK')
  assert.equal(errors, 0)
} finally {
  await browser?.close()
  await server.close()
  rmSync(root, { recursive: true, force: true })
}
