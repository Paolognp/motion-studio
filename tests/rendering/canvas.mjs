/**
 * Run with node tests/rendering/canvas.mjs after installing Playwright Chromium.
 * Uses source modules, not a fake canvas implementation.
 */
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import assert from 'node:assert/strict'

const server = await createServer({
  configFile: false,
  appType: 'custom',
  logLevel: 'error',
  publicDir: false,
  server: { host: '127.0.0.1', port: 0, strictPort: false },
  cacheDir: 'node_modules/.vite-canvas',
})
server.middlewares.use('/probe', (_req, res) => {
  res.setHeader('Content-Type', 'text/html')
  res.end('<!doctype html><title>Composition</title>')
})
await server.listen()
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, headless: true })
  const page = await browser.newPage()
  await page.goto(server.resolvedUrls.local[0] + 'probe')
  const check = await page.evaluate(async () => {
    const { makeClip, makeSequence } = await import('/src/core/model.ts')
    const { makeEffect, effects } = await import('/src/core/effects.ts')
    const { upsert } = await import('/src/core/keys.ts')
    const { draw } = await import('/src/core/composition.ts')
    const canvas = document.createElement('canvas')
    canvas.width = 160
    canvas.height = 90
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    const s = makeSequence('Test', 320, 180, 30)
    s.background = '#000000'
    const first = makeClip('graphic', 'Red', 0, 60)
    first.fontSize = 320
    first.color = '#ff0000'
    const second = { ...makeClip('graphic', 'Blue', 30, 60), fontSize: 320, color: '#0000ff' }
    second.transition = { type: 'cross', frames: 30, ease: 'linear' }
    s.tracks[2].clips = [second, first]
    const read = (x = 80, y = 45) => Array.from(ctx.getImageData(x, y, 1, 1).data).slice(0, 3)
    const paint = (frame) => {
      draw(canvas, s, frame, new Map())
      return read()
    }
    const start = paint(10),
      mid = paint(45),
      finish = paint(60),
      end = paint(90)
    const top = makeClip('graphic', 'Dot', 0, 60)
    top.fontSize = 40
    top.color = '#00ff00'
    top.keys = upsert(top, 'x', 0, -100)
    top.keys = upsert(top, 'x', 40, 100)
    s.tracks[1].clips = [top]
    const posA = paint(0),
      posB = read(30),
      posC = paint(20)
    top.effects = [makeEffect('chroma')]
    const keyed = paint(20)
    top.effects = [makeEffect('invert')]
    const negative = paint(20)
    top.effects = [makeEffect('grayscale')]
    const gray = paint(20)
    const registered = []
    for (const name of Object.keys(effects)) {
      top.effects = [makeEffect(name)]
      paint(20)
      registered.push(name)
    }
    top.effects = []
    top.mask = 'circle'
    paint(20)
    const edge = read(89, 54)
    top.invert = true
    const cutout = paint(20)
    top.feather = 1
    const softened = paint(20)
    s.tracks[1].hidden = true
    const title = makeClip('text', 'I', 12, 10)
    title.fontSize = 80
    s.tracks[0].clips = [title]
    paint(14)
    const hasText = ctx.getImageData(0, 0, 160, 90).data.some((v, i) => i % 4 === 1 && v > 190)
    paint(22)
    const stays = ctx.getImageData(0, 0, 160, 90).data.some((v, i) => i % 4 === 1 && v > 190)
    canvas.width = 90
    canvas.height = 160
    paint(24)
    const letterbox = read(10, 10),
      center = read(45, 80)
    return {
      start,
      mid,
      finish,
      end,
      posA,
      posB,
      posC,
      keyed,
      negative,
      gray,
      registered,
      edge,
      cutout,
      softened,
      hasText,
      stays,
      letterbox,
      center,
    }
  })
  const red = [255, 0, 0],
    green = [0, 255, 0],
    black = [0, 0, 0]
  for (const key of ['start', 'posA', 'keyed', 'edge', 'cutout', 'softened', 'center'])
    assert.deepEqual(check[key], red, key)
  assert.deepEqual(check.finish, [0, 0, 255])
  assert.deepEqual(check.end, black)
  for (const n of [0, 2]) assert.ok(Math.abs(check.mid[n] - 127.5) <= 1, 'Dissolve channel ' + n)
  assert.equal(check.mid[1], 0)
  assert.deepEqual(check.posB, green)
  assert.deepEqual(check.posC, green)
  assert.deepEqual(check.negative, [255, 0, 255])
  assert.ok(check.gray.every((v) => v === check.gray[0]))
  assert.deepEqual(check.letterbox, black)
  assert.equal(check.hasText, true)
  assert.equal(check.stays, false)
  console.log('Canvas 2D OK · Chromium ' + browser.version(), JSON.stringify(check))
} finally {
  await browser?.close()
  await server.close()
}
