import { createServer } from 'vite'
import { chromium } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

// Three consecutive color fields from an original 25 fps source. The timeline
// is 30 fps and the additional range check applies both a slip and a retime.
const source = execFileSync('ffmpeg', [
  '-v',
  'error',
  ...['red', 'blue', 'white'].flatMap((c) => ['-f', 'lavfi', '-i', 'color=' + c + ':r=25:s=320x180:d=1']),
  '-filter_complex',
  '[0:v][1:v][2:v]concat=n=3:v=1:a=0',
  '-c:v',
  'libvpx',
  '-threads',
  '2',
  '-deadline',
  'realtime',
  '-f',
  'webm',
  'pipe:1',
])
const server = await createServer({
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 0, strictPort: false },
  cacheDir: 'node_modules/.vite-scenes',
})
await server.listen()
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true })
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(server.resolvedUrls.local[0])
  const id = (key) => page.getByTestId(key)
  await id('new-project').click()
  await id('resolution').selectOption('1280x720')
  await id('create-project').click()
  await id('media-input').setInputFiles({ buffer: source, name: 'scene.webm', mimeType: 'video/webm' })
  await id('add-scene.webm').click()
  await page.getByText('Detección de escenas', { exact: true }).click()
  await id('scan-scenes').click()
  await page.locator('.tl-ruler button').last().waitFor()
  const markers = () => page.locator('.tl-ruler button').evaluateAll((items) => items.map((el) => el.title))
  assert.deepEqual(await markers(), ['Escena · 30 · 00:00:01:00', 'Escena · 60 · 00:00:02:00'])
  await id('scan-scenes').click()
  await id('scan-scenes').waitFor()
  assert.equal((await markers()).length, 2)
  await id('undo').click()
  await page.locator('.tl-ruler button').first().waitFor({ state: 'detached' })
  const report = await page.evaluate(async (base64) => {
    const { detectScenes } = await import('/src/core/scenes.ts')
    const blob = new Blob([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], { type: 'video/webm' })
    const clip = { start: 7, offset: 12, duration: 39, speed: 2 }
    const hits = await detectScenes(blob, clip, 30, 0.24, new AbortController().signal)
    const abort = new AbortController()
    let cancelled = false,
      stoppedAt = 0
    try {
      await detectScenes(blob, clip, 30, 0.24, abort.signal, (count) => {
        stoppedAt = count
        abort.abort()
      })
    } catch (e) {
      cancelled = e.name === 'AbortError'
    }
    return { hits, cancelled, stoppedAt }
  }, source.toString('base64'))
  assert.deepEqual(
    report.hits.map((h) => h.frame),
    [16, 31],
  )
  assert.equal(report.cancelled, true)
  assert.equal(report.stoppedAt, 1)
  assert.deepEqual(errors, [])
  console.log('Scene detector OK', browser.version(), report)
} finally {
  await browser?.close()
  await server.close()
}
