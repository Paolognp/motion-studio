// End-to-end signal test with native FFmpeg as an independent decoder.
// Native tools create fixtures and inspect the downloaded browser export only.
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import assert from 'node:assert/strict'

const dir = process.env.SYNC_DIR ? resolve(process.env.SYNC_DIR) : mkdtempSync(join(tmpdir(), 'motion-sync-'))
mkdirSync(dir, { recursive: true })
const ff = (...args) => execFileSync('ffmpeg', ['-nostdin', '-y', '-v', 'error', ...args])
const frames = [3, 24, 54, 84, 114, 126]
const events = (scale) =>
  frames.map((n, i) => 'between(n,' + n * scale + ',' + ((n + (i === 0 ? 3 : 6)) * scale - 1) + ')').join('+')
const expected = [0.6, 1.4, 2.2, 3]
function make(input, vfr, mp4) {
  // Flashes and tones at both ends lie outside the trimmed source interval.
  ff(
    '-f',
    'lavfi',
    '-i',
    'color=c=black:size=320x180:r=30:d=4.5',
    '-f',
    'lavfi',
    '-i',
    "aevalsrc='0.4*sin(2*PI*960*t)*(" + events(1600) + ")':s=48000:d=4.5",
    '-vf',
    "drawbox=color=white:thickness=fill:enable='" +
      events(1) +
      "'" +
      (vfr ? ",select='not(eq(mod(n,3),1))'" : ''),
    '-fps_mode',
    'passthrough',
    '-g',
    '30',
    '-threads',
    '2',
    ...(mp4
      ? ['-c:v', 'libx264', '-preset', 'fast', '-c:a', 'aac']
      : ['-c:v', 'libvpx', '-deadline', 'realtime', '-c:a', 'libopus']),
    input,
  )
  const inputTimes = JSON.parse(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'frame=pts_time',
      '-of',
      'json',
      input,
    ]),
  ).frames.map((f) => +f.pts_time)
  const intervals = inputTimes.slice(1).map((n, i) => n - inputTimes[i])
  assert.equal(Math.max(...intervals) > 0.05, vfr, 'Unexpected input timing')
  return inputTimes.length
}
function inspect(output) {
  const stream = JSON.parse(
    execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', output]),
  )
  const video = stream.streams.find((s) => s.codec_type === 'video')
  const audio = stream.streams.find((s) => s.codec_type === 'audio')
  assert.equal(video.avg_frame_rate, '25/1')
  assert.equal(audio.sample_rate, '48000')
  assert.ok(Math.abs(Number(stream.format.duration) - 3.2) <= 0.05)
  const times = JSON.parse(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'frame=pts_time',
      '-of',
      'json',
      output,
    ]),
  ).frames.map((f) => +f.pts_time)
  const pixels = ff(
    '-i',
    output,
    '-an',
    '-vf',
    'scale=1:1,format=gray',
    '-fps_mode',
    'passthrough',
    '-f',
    'rawvideo',
    '-',
  )
  assert.equal(pixels.length, 80)
  assert.equal(times.length, 80)
  const flashes = []
  pixels.forEach((v, i) => {
    if (v > 180 && (!i || pixels[i - 1] <= 180)) flashes.push(times[i])
  })
  const pcm = ff('-i', output, '-vn', '-ac', '1', '-ar', '48000', '-f', 'f32le', '-')
  const firstAudio = JSON.parse(
    execFileSync('ffprobe', [
      '-v',
      'error',
      '-select_streams',
      'a:0',
      '-read_intervals',
      '%+#3',
      '-show_entries',
      'frame=pts_time',
      '-of',
      'json',
      output,
    ]),
  ).frames[0]
  const audioStart = Number(firstAudio.pts_time)
  assert.ok(Number.isFinite(audioStart), 'No first audio PTS')
  const sounds = []
  let prev = -48000
  for (let i = 0; i < pcm.length / 4; i++) {
    if (Math.abs(pcm.readFloatLE(4 * i)) < 0.12) continue
    if (i - prev > 2400) sounds.push(audioStart + i / 48000)
    prev = i
  }
  assert.equal(flashes.length, 4, 'Unexpected visual event count')
  assert.equal(sounds.length, 4, 'Unexpected audio event count')
  const skew = flashes.map((v, i) => (sounds[i] - v) * 1000)
  const round = (v) => Number(v.toFixed(3))
  const facts = {
    video: video.codec_name,
    audio: audio.codec_name,
    frames: pixels.length,
    seconds: +stream.format.duration,
    flashMs: flashes.map((v) => round(v * 1000)),
    toneMs: sounds.map((v) => round(v * 1000)),
    skewMs: skew.map(round),
  }
  for (let i = 0; i < 4; i++) {
    assert.ok(Math.abs(expected[i] - flashes[i]) <= 0.041, 'Flash timing ' + JSON.stringify(facts))
    assert.ok(Math.abs(expected[i] - sounds[i]) <= 0.03, 'Audio timing ' + JSON.stringify(facts))
    assert.ok(Math.abs(skew[i]) <= 41, 'A/V skew ' + JSON.stringify(facts))
  }
  return facts
}
const server = await createServer({
  cacheDir: join(dir, 'cache'),
  optimizeDeps: { include: ['mediabunny'] },
  server: { hmr: false, host: '127.0.0.1', port: 5932 },
  plugins: [
    {
      name: 'sync-test',
      configureServer(s) {
        s.middlewares.use('/sync.html', (_req, res) => {
          res.setHeader('Content-Type', 'text/html')
          res.end('<!doctype html><meta charset="utf-8"><title>Sync</title><input type="file">')
        })
      },
    },
  ],
})
let browser
try {
  await server.listen()
  browser = await chromium.launch({ headless: true, executablePath: process.env.CHROMIUM_PATH })
  console.log('Chromium', browser.version())
  const cases = [
    ['webm', false],
    ['webm', true],
  ]
  if (process.argv.includes('--mp4')) cases.push(['mp4', false])
  for (const [format, vfr] of cases) {
    const label = (vfr ? 'variable' : 'constant') + '.' + format
    const input = join(dir, 'in-' + label),
      output = join(dir, 'out-' + label)
    const inputFrames = make(input, vfr, format === 'mp4')
    const page = await browser.newPage({ acceptDownloads: true })
    await page.goto(server.resolvedUrls.local[0] + 'sync.html')
    await page.locator('input').setInputFiles(input)
    const result = await page.evaluate(async (format) => {
      const { makeSequence, makeProject, makeClip } = await import('/src/core/model.ts')
      const { probe } = await import('/src/core/import.ts')
      const { defaultSettings, render } = await import('/src/core/export.ts')
      const source = document.querySelector('input').files[0]
      const asset = await probe(source)
      const files = new Map([[asset.id, source]])
      const s = makeSequence('Sync', 320, 180, 30)
      const p = makeProject('Sync', s)
      p.assets.push(asset)
      const clip = makeClip('video', 'Pulse', 6, 90, asset.id)
      clip.offset = 9
      clip.speed = 1.25
      s.tracks[2].clips.push(clip)
      const settings = { ...defaultSettings(s), format, fps: 25 }
      const start = performance.now()
      const info = await render(p, s, files, settings, AbortSignal.timeout(90000), () => {})
      const link = document.body.appendChild(document.createElement('a'))
      link.href = URL.createObjectURL(info.blob)
      link.download = 'sync.' + format
      link.textContent = 'Download'
      return { method: info.method, renderMs: Math.round(performance.now() - start) }
    }, format)
    const pending = page.waitForEvent('download')
    await page.locator('a').click()
    await (await pending).saveAs(output)
    await page.close()
    console.log(JSON.stringify({ label, inputFrames, ...result, ...inspect(output) }))
  }
} finally {
  await browser?.close()
  await server.close()
  if (!process.env.SYNC_DIR) rmSync(dir, { recursive: true, force: true })
}
