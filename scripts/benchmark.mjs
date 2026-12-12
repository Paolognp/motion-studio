// Run after npm run prepare:assets. Requires ffmpeg, ffprobe and Playwright Chromium.
// Original, synthetic low-entropy footage. This test exercises the real browser modules.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { strict as assert } from 'node:assert'

const root = process.env.BENCH_DIR
  ? resolve(process.env.BENCH_DIR)
  : mkdtempSync(join(tmpdir(), 'motion-bench-'))
mkdirSync(root, { recursive: true })
// A short cadence check catches the 33/34 ms WebM timestamp alternation.
function squarePositions(filename, width) {
  const row = execFileSync('ffmpeg', [
    '-v',
    'error',
    '-i',
    filename,
    '-an',
    '-vf',
    'crop=' + width + ':2:0:50,format=rgb24',
    '-frames:v',
    '30',
    '-f',
    'rawvideo',
    '-',
  ])
  return Array.from({ length: 30 }, (_, i) => {
    let x = width - 1
    while (x >= 0 && row[i * width * 6 + x * 3 + 1] < 110) x--
    return x
  })
}
function measureTones(filename) {
  const raw = execFileSync('ffmpeg', [
    '-v',
    'error',
    '-i',
    filename,
    '-vn',
    '-ss',
    '0.5',
    '-t',
    '0.25',
    '-ar',
    '48000',
    '-ac',
    '1',
    '-f',
    'f32le',
    '-',
  ])
  function amplitude(hz) {
    let re = 0,
      im = 0
    for (let i = 0; i < 12000; i++) {
      const sample = raw.readFloatLE(i * 4),
        angle = (i * hz * Math.PI) / 24000
      re += sample * Math.cos(angle)
      im += sample * Math.sin(angle)
    }
    return Math.hypot(re, im) / 6000
  }
  const a = amplitude(440),
    b = amplitude(880)
  assert.ok(a > 0.075 && b / a > 0.22 && b / a < 0.38, 'Mix amplitude ' + a + ' / ' + b)
  return [a, b].map((n) => Number(n.toFixed(4)))
}
const server = await createServer({
  optimizeDeps: { include: ['mediabunny'] },
  server: { hmr: false, host: '127.0.0.1', port: 5357 },
  plugins: [
    {
      name: 'benchmark',
      configureServer(server) {
        server.middlewares.use('/benchmark.html', (_req, res) => {
          res.setHeader('Content-Type', 'text/html')
          res.end(
            '<!doctype html><meta charset="utf-8"><title>Motion Studio</title><link rel="stylesheet" href="/node_modules/@fontsource-variable/inter/index.css"><input type="file" multiple>',
          )
        })
      },
    },
  ],
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
    headless: true,
    args: ['--enable-precise-memory-info'],
  })
  console.log('Browser', browser.version(), 'Node', process.version)
  const matrix = process.argv.includes('--formats')
    ? [
        ['webm', 320, 180, 2, 30],
        ['webm', 320, 180, 2, 25, 'vp9'],
        ['mp4', 320, 180, 2, 30],
        ['wav', 320, 180, 2, 30],
        ['mp3', 320, 180, 2, 30],
        ['gif', 320, 180, 2, 12],
      ]
    : [
        ['webm', 1280, 720, 10, 30],
        ['webm', 1280, 720, 30, 30],
        ['webm', 1920, 1080, 60, 30],
      ]
  for (const [format, w, h, seconds, fps, codec = 'vp8'] of matrix) {
    console.log('Start', w, h, seconds, format, codec)
    const make = (...args) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...args])
    const video = join(root, 'source.webm')
    const music = join(root, 'sine.wav')
    make(
      '-f',
      'lavfi',
      '-i',
      'color=c=0x232350:s=' + w + 'x' + h + ':r=30:d=' + seconds,
      '-f',
      'lavfi',
      '-i',
      'color=c=0x21b5a3:s=60x60:r=30:d=' + seconds,
      '-f',
      'lavfi',
      '-i',
      'sine=f=440:r=48000:d=' + seconds,
      '-filter_complex',
      "[0:v][1:v]overlay=x='mod(t*230,W+60)-60':y=36[v]",
      '-map',
      '[v]',
      '-map',
      '2:a',
      '-c:v',
      'libvpx',
      '-threads',
      '2',
      '-deadline',
      'realtime',
      '-cpu-used',
      '6',
      '-b:v',
      '1M',
      '-g',
      '30',
      '-c:a',
      'libopus',
      video,
    )
    make('-f', 'lavfi', '-i', 'sine=f=880:r=44100:d=' + seconds, music)
    const page = await browser.newPage({ acceptDownloads: true })
    page.on('pageerror', (e) => console.error(e))
    page.on('console', (msg) => {
      if (msg.type() === 'error' || msg.type() === 'warning')
        console.log('browser:', msg.text().slice(0, 220))
    })
    await page.goto(server.resolvedUrls.local[0] + 'benchmark.html')
    await page.locator('input').setInputFiles([video, music])
    const download = page.waitForEvent('download', { timeout: 0 }).catch(() => null)
    const result = await page.evaluate(
      async ({ w, h, seconds, format, fps, codec }) => {
        const { makeProject, makeSequence, makeClip, uid } = await import('/src/core/model.ts')
        const { probe } = await import('/src/core/import.ts')
        const { render, defaultSettings } = await import('/src/core/export.ts')
        const p = makeProject('Benchmark', makeSequence('Main', w, h, 30))
        const s = p.sequences[0],
          files = new Map()
        const stamp = performance.now()
        for (const file of document.querySelector('input').files) {
          const a = await probe(file)
          p.assets.push(a)
          files.set(a.id, file)
        }
        if (!p.assets[0].hasAudio || !p.assets[0].thumb || !p.assets[1].wave?.length)
          throw Error('Import metadata')
        const imported = performance.now() - stamp
        const n = seconds * 30,
          part = n / 10
        for (let i = 0; i < 10; i++) {
          const c = makeClip('video', 'Cut ' + i, i * part, part, p.assets[0].id)
          c.offset = i * part
          if (i === 4) c.transition = { type: 'wipe', frames: Math.min(15, part), ease: 'smooth' }
          s.tracks[2].clips.push(c)
        }
        const title = makeClip('text', 'MOTION', 0, n)
        title.fontSize = h / 10
        title.keys = [
          { id: uid(), frame: 0, property: 'x', ease: 'smooth', value: -w / 4 },
          { id: uid(), frame: n - 1, property: 'x', ease: 'linear', value: w / 4 },
        ]
        s.tracks[0].clips.push(title)
        const shape = makeClip('graphic', 'Circle', 0, n)
        shape.color = '#6156be'
        shape.shape = 'circle'
        shape.fontSize = h * 0.35
        s.tracks[1].clips.push(shape)
        const music = makeClip('audio', 'Bed', 0, n, p.assets[1].id)
        music.audio.fadeIn = 10
        music.audio.volume = 0.3
        s.tracks[3].clips.push(music)
        const o = { ...defaultSettings(s), format, fps, codec }
        const started = performance.now()
        let heap = 0
        const info = await render(p, s, files, o, AbortSignal.timeout(900000), () => {
          heap = Math.max(heap, performance.memory?.usedJSHeapSize || 0)
        })
        const elapsed = performance.now() - started
        const a = document.createElement('a')
        a.href = URL.createObjectURL(info.blob)
        a.download = 'result.' + format
        a.click()
        return {
          importMs: Math.round(imported),
          renderMs: Math.round(elapsed),
          frames: info.frames,
          peak: info.peak,
          method: info.method,
          decoded: info.decoded,
          jsHeapMiB: Math.round(heap / 1048576),
          bytes: info.blob.size,
        }
      },
      { w, h, seconds, format, fps, codec },
    )
    const output = join(root, 'motion-' + w + 'x' + h + '-' + seconds + 's-' + fps + 'fps.' + format)
    await (await download).saveAs(output)
    await page.close()
    const probe = JSON.parse(
      execFileSync('ffprobe', [
        '-v',
        'error',
        '-count_packets',
        '-show_streams',
        '-show_format',
        '-of',
        'json',
        output,
      ]),
    )
    const v = probe.streams.find((s) => s.codec_type === 'video'),
      a = probe.streams.find((s) => s.codec_type === 'audio')
    assert.equal(!!a, format !== 'gif')
    assert.equal(!!v, !['wav', 'mp3'].includes(format))
    if (v) {
      assert.equal(v.width, w)
      assert.equal(v.height, h)
      assert.equal(+v.nb_read_packets, seconds * fps)
    }
    assert.ok(Math.abs(Number(probe.format.duration) - seconds) < 0.12, 'duration ' + probe.format.duration)
    make('-xerror', '-i', output, '-f', 'null', '-')
    if (w >= 1280) {
      const a = squarePositions(video, w),
        b = squarePositions(output, w)
      const dx = Math.max(...a.map((x, i) => Math.abs(x - b[i])))
      assert.ok(dx <= 2, 'First 30 frames: square displacement mismatch of ' + dx + ' pixels')
      result.maxSquareDelta = dx
    }
    if (a) result.tones = measureTones(output)
    console.log(
      JSON.stringify({
        ...result,
        format,
        w,
        h,
        seconds,
        fps,
        codecs: [v?.codec_name, a?.codec_name],
        duration: Number(probe.format.duration),
      }),
    )
  }
} finally {
  await browser?.close()
  await server.close()
  if (!process.env.BENCH_DIR) rmSync(root, { recursive: true, force: true })
}
