// Standalone Chromium + real Web Audio integration test. Requires native FFmpeg for synthetic inputs.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'motion-audio-'))
function fixture(...args) {
  execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', ...args], { cwd: dir })
}
const server = await createServer({
  configFile: false,
  cacheDir: join(dir, 'cache'),
  server: { hmr: false, host: '127.0.0.1', port: 5930 },
  plugins: [
    {
      name: 'probe',
      configureServer(s) {
        s.middlewares.use('/probe', (_req, res) => {
          res.setHeader('Content-Type', 'text/html')
          res.end('<!doctype html><html lang="en"><title>Audio test</title><input type=file multiple></html>')
        })
      },
    },
  ],
})
let browser
try {
  fixture(
    '-f',
    'lavfi',
    '-i',
    'sine=frequency=441:sample_rate=44100:duration=3',
    '-af',
    'volume=4',
    'signal.wav',
  )
  fixture(
    '-f',
    'lavfi',
    '-i',
    'testsrc2=size=320x180:rate=30:duration=3',
    '-i',
    'signal.wav',
    '-c:v',
    'libvpx',
    '-deadline',
    'realtime',
    '-c:a',
    'libopus',
    '-shortest',
    'signal.webm',
  )
  fixture('-i', 'signal.webm', '-c:v', 'copy', '-an', 'silent.webm')
  fixture('-i', 'signal.webm', '-c:v', 'libx264', '-c:a', 'aac', 'signal.mp4')
  fixture('-i', 'signal.webm', '-c', 'copy', 'signal.mkv')
  for (const [file, codec] of [
    ['mp3', 'libmp3lame'],
    ['flac', 'flac'],
    ['m4a', 'aac'],
    ['ogg', 'libvorbis'],
    ['aac', 'aac'],
  ])
    fixture('-i', 'signal.wav', '-c:a', codec, 'signal.' + file)
  for (const file of ['png', 'jpg', 'webp', 'gif'])
    fixture('-i', 'signal.webm', '-frames:v', file === 'gif' ? '3' : '1', 'still.' + file)
  writeFileSync(join(dir, 'bad.mp4'), 'Damaged file')
  writeFileSync(join(dir, 'bad.png'), '<svg />')
  await server.listen()
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_PATH,
    args: ['--autoplay-policy=no-user-gesture-required'],
  })
  console.log('Chromium', browser.version())
  const page = await browser.newPage()
  page.on('console', (msg) => console.log(msg.text()))
  const errors = []
  page.on('pageerror', (err) => errors.push(err))
  await page.goto(server.resolvedUrls.local[0] + 'probe')
  await page.setInputFiles(
    'input',
    readdirSync(dir)
      .filter((n) => n.includes('.'))
      .map((n) => join(dir, n)),
  )
  await page.evaluate(async () => {
    const { probe, rasterizeSVG } = await import('/src/core/import.ts')
    const { makeSequence, makeClip } = await import('/src/core/model.ts')
    const { mix, playAudio, clearAudio } = await import('/src/core/audio.ts')
    const files = new Map()
    const media = new Map()
    function check(ok, description) {
      if (!ok) throw Error(description)
    }
    function near(label, value, target, tolerance = 0.003) {
      check(
        Math.abs(value - target) <= tolerance,
        label + ' expected ' + target + ' ± ' + tolerance + ', received ' + value,
      )
      console.log(label, value)
    }
    function peak(b, ch = 0, a = 0, end = b.duration) {
      return b
        .getChannelData(ch)
        .subarray(Math.round(b.sampleRate * a), Math.round(b.sampleRate * end))
        .reduce((m, v) => Math.max(m, Math.abs(v)), 0)
    }
    const svg = (body) => new File([body], 'badge.svg', { type: 'image/svg+xml' })
    const badge = (shape) => '<svg viewBox="0 0 96 64" xmlns="http://www.w3.org/2000/svg">' + shape + '</svg>'
    for (const invalid of [
      badge('<style/>'),
      badge('<line stroke="url(#paint)"/>'),
      badge('<image/>'),
      badge('<circle r="4" onload=""/>'),
      badge(' '.repeat(262144)),
    ]) {
      const rejected = await rasterizeSVG(svg(invalid), 'en').then(
        () => false,
        () => true,
      )
      check(rejected, 'Invalid SVG accepted')
    }
    const original = svg(
      badge(
        '<g fill="#1256ab"><rect width="32" height="32"/><circle cx="64" cy="32" r="16" fill="#ffeedd"/></g>',
      ),
    )
    const png = await rasterizeSVG(original, 'en')
    check(png.type === 'image/png' && png.name === 'badge.svg.png', 'Invalid raster name or MIME type')
    const image = await probe(png)
    check(
      image.kind === 'image' && image.width === 96 && image.height === 64 && image.codec === 'png',
      'Raster metadata',
    )
    const bitmap = await createImageBitmap(png)
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(bitmap, 0, 0)
    bitmap.close()
    const rgba = (x, y) => Array.from(ctx.getImageData(x, y, 1, 1).data).join(',')
    check(
      rgba(4, 4) === '18,86,171,255' && rgba(64, 32) === '255,238,221,255' && rgba(95, 63) === '0,0,0,0',
      'Raster geometry or alpha',
    )
    console.log('SVG geometry and rejected inputs OK')
    for (const file of document.querySelector('input').files) {
      let asset
      try {
        asset = await probe(file, 'en')
      } catch (e) {
        if (!/^(bad\.|signal\.(mp4|m4a|aac)$)/.test(file.name)) throw e
        console.log('Rejected', file.name, e.message)
        continue
      }
      check(!file.name.startsWith('bad.'), 'Corrupt media accepted')
      if (asset.kind !== 'audio')
        check(
          asset.thumb?.startsWith('data:image/') && asset.width === 320 && asset.height === 180,
          file.name + ' dimensions or thumbnail',
        )
      if (asset.kind !== 'image') {
        check(Math.abs(asset.duration - 3) < 0.06, file.name + ' duration')
        if (asset.kind === 'audio')
          check(asset.thumb?.startsWith('data:image/png'), file.name + ' missing audio thumbnail')
        if (file.name !== 'silent.webm')
          check(asset.hasAudio && Math.max(...asset.wave) > 0.3, file.name + ' missing audio peaks')
        else check(!asset.hasAudio && !asset.wave, 'Invented audio in muted video')
      }
      console.log(
        'Probed',
        file.name,
        asset.codec,
        asset.duration,
        asset.fps,
        asset.sampleRate,
        asset.channels,
      )
      files.set(asset.id, file)
      media.set(file.name, asset)
    }
    const wav = media.get('signal.wav')
    const s = makeSequence('Test', 1280, 720, 30)
    const t = s.tracks[3],
      v = s.tracks[2]
    const c = makeClip('audio', 'Test', 15, 60, wav.id)
    t.clips.push(c)
    c.audio.volume = 0.5
    t.audio.volume = 0.8
    s.master.volume = 0.5
    s.minimum = 90
    let b = await mix(s, files, 0, 90)
    check(b.length === 144000 && b.numberOfChannels === 2, 'Stereo length')
    near('gain', peak(b), 0.1)
    near('right', peak(b, 1), 0.1)
    near('before', peak(b, 0, 0, 0.49), 0)
    near('after', peak(b, 0, 2.51), 0)
    c.audio.pan = 1
    b = await mix(s, files, 30, 45)
    near('pan L', peak(b), 0)
    near('pan R', peak(b, 1), 0.2)
    check(b.length === 24000, 'Subrange samples')
    c.audio.pan = 0
    c.speed = 2
    c.offset = 15
    b = await mix(s, files, 15, 45)
    const data = b.getChannelData(0)
    const crossings = data.reduce((n, x, i) => n + (x >= 0 && data[i - 1] < 0 ? 1 : 0), 0)
    near('frequency at 2x', crossings, 882, 2)
    c.speed = 1
    c.offset = 0
    c.audio.fadeIn = c.audio.fadeOut = 30
    b = await mix(s, files, 0, 90)
    near('fade-in', peak(b, 0, 0, 1), 0.05)
    near('fade-out', peak(b, 0, 2), 0.05)
    c.audio.fadeIn = c.audio.fadeOut = 0
    c.keys = [
      { id: 'vol', property: 'volume', value: 0, frame: 0, ease: 'linear' },
      { id: 'vol2', property: 'volume', value: 1, frame: 60, ease: 'linear' },
    ]
    b = await mix(s, files, 0, 90)
    for (let i = 0; i < 4; i++)
      near('automation ' + i, peak(b, 0, 0.5 + i * 0.5, 1 + i * 0.5), 0.05 * (i + 1))
    c.keys = []
    const c2 = structuredClone(c)
    c2.id = 'next'
    c2.start = 45
    c2.transition = { type: 'cross', ease: 'linear', frames: 30 }
    t.clips.push(c2)
    b = await mix(s, files, 0, 105)
    near('cross', peak(b, 0, 1.5, 2.5), 0.1)
    s.master.volume = c.audio.volume = c2.audio.volume = 3
    s.master.limit = true
    b = await mix(s, files, 0, 90)
    near('limiter', peak(b), 0.98)
    t.solo = true
    const vi = makeClip('video', 'vid', 0, 90, media.get('signal.webm').id)
    v.clips.push(vi)
    t.audio.mute = true
    b = await mix(s, files, 0, 90)
    near('solo-mute', peak(b), 0)
    t.solo = false
    s.master.volume = 1
    b = await mix(s, files, 0, 90)
    near('Opus decode', peak(b), 0.5, 0.05)
    const ctrl = new AbortController()
    const audio = await playAudio(s, files, 0, ctrl.signal, 1)
    await new Promise((r) => setTimeout(r, 350))
    check(audio.frame() > 0, 'Live clock')
    near('meter', audio.meters().master, 0.5, 0.06)
    ctrl.abort()
    check(!Object.keys(audio.meters()).length, 'Aborted graph readers')
    clearAudio()
    near('cold decode', peak(await mix(s, files, 0, 90)), 0.5, 0.05)
    console.log('Audio integration OK')
  })
  if (errors.length) throw errors[0]
} finally {
  await browser?.close()
  await server.close()
  rmSync(dir, { recursive: true, force: true })
}
