import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { mkdirSync, writeFileSync } from 'node:fs'

const root = 'tests/generated'
function fixtures() {
  mkdirSync(root, { recursive: true })
  const ff = (args: string[]) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args])
  const colors = (c: string) => ['-f', 'lavfi', '-i', 'color=' + c + ':s=1280x720:r=30:d=1']
  const vp = [
    '-an',
    '-c:v',
    'libvpx',
    '-threads',
    '3',
    '-deadline',
    'realtime',
    '-b:v',
    '900k',
    '-colorspace',
    'smpte170m',
    '-color_primaries',
    'smpte170m',
    '-color_trc',
    'smpte170m',
    '-color_range',
    'tv',
  ]
  ff([
    ...colors('red'),
    ...colors('blue'),
    '-filter_complex',
    '[0:v][1:v]concat=n=2:v=1:a=0',
    ...vp,
    join(root, 'a.webm'),
  ])
  ff(['-f', 'lavfi', '-i', 'color=lime:s=1280x720:r=25:d=2', ...vp, join(root, 'b.webm')])
  ff([
    '-f',
    'lavfi',
    '-i',
    'color=yellow:s=120x120',
    '-frames:v',
    '1',
    '-threads',
    '1',
    join(root, 'tile.png'),
  ])
  ff([
    '-f',
    'lavfi',
    '-i',
    'aevalsrc=0.2*sin(2*PI*440*t)+if(between(t\\,2.5\\,2.6)\\,0.7*sin(2*PI*2000*t)\\,0):s=48000:d=3.3',
    join(root, 'signal.wav'),
  ])
  return ['a.webm', 'b.webm', 'tile.png', 'signal.wav'].map((n) => join(root, n))
}

function inspect(file: string) {
  const streams = JSON.parse(
    execFileSync(
      'ffprobe',
      ['-v', 'error', '-show_streams', '-count_frames', '-show_format', '-of', 'json', file],
      { encoding: 'utf8' },
    ),
  )
  const [v, a] = streams.streams
  expect(v).toMatchObject({
    codec_name: 'vp8',
    width: 1280,
    height: 720,
    nb_read_frames: '99',
    r_frame_rate: '30/1',
  })
  expect(a.codec_name).toBe('opus')
  expect(Math.abs(Number(streams.format.duration) - 3.3)).toBeLessThan(1 / 30)
  const decode = (args: string[]) =>
    execFileSync('ffmpeg', ['-v', 'error', '-xerror', '-i', file, ...args, 'pipe:1'], {
      maxBuffer: 32 * 1024 * 1024,
    })
  const rgb = decode([
    '-an',
    '-vf',
    'scale=320:180',
    '-fps_mode',
    'passthrough',
    '-pix_fmt',
    'rgb24',
    '-f',
    'rawvideo',
  ])
  const pixel = (f: number, x = 270, y = 156) =>
    Array.from(rgb.subarray((f * 180 * 320 + y * 320 + x) * 3, (f * 180 * 320 + y * 320 + x) * 3 + 3))
  const count = (f: number, match: (r: number, g: number, b: number) => boolean) => {
    let n = 0
    for (let i = f * 320 * 180 * 3; i < (f + 1) * 320 * 180 * 3; i += 3)
      if (match(rgb[i], rgb[i + 1], rgb[i + 2])) n++
    return n
  }
  const yellow = (f: number) => count(f, (r, g, b) => r > 190 && g > 190 && b < 75)
  const white = (f: number) => count(f, (r, g, b) => Math.min(r, g, b) > 185)
  expect(pixel(2)[0]).toBeGreaterThan(215)
  expect(pixel(22)[0]).toBeGreaterThan(80)
  expect(pixel(22)[1]).toBeGreaterThan(80)
  expect(pixel(74)[1]).toBeGreaterThan(215)
  expect(pixel(75)[2]).toBeGreaterThan(215)
  expect(white(5)).toBeGreaterThan(80)
  expect(white(53)).toBeLessThan(25)
  expect(yellow(0)).toBeGreaterThan(600)
  expect(yellow(16)).toBeGreaterThan(2 * yellow(0))
  expect(yellow(97)).toBeLessThan(20)
  expect(pixel(3, 60, 50)[1]).toBeGreaterThan(205)
  const samples = decode(['-vn', '-ac', '1', '-ar', '48000', '-f', 'f32le'])
  let peak = 0,
    hit = -1
  for (let i = 0; i < samples.length / 4; i++) {
    const level = Math.abs(samples.readFloatLE(i * 4))
    if (i < 48000) peak = Math.max(peak, level)
    if (level > 0.2 && hit < 0) hit = i / 48000
  }
  expect(peak).toBeGreaterThan(0.05)
  expect(peak).toBeLessThan(0.15)
  expect(Math.abs(hit - 2.5)).toBeLessThan(1 / 30)
  const results = {
    bytes: Number(streams.format.size),
    duration: Number(streams.format.duration),
    frames: +v.nb_read_frames,
    fps: v.r_frame_rate,
    video: v.codec_name,
    audio: a.codec_name,
    backgroundRGB: [2, 22, 74, 75].map((f) => [f, pixel(f)]),
    titlePixels: [white(5), white(53)],
    tilePixels: [yellow(0), yellow(16), yellow(97)],
    peak,
    hit,
    deltaMs: (hit - 2.5) * 1000,
  }
  writeFileSync(join(root, 'validation.json'), JSON.stringify(results, null, 2))
  console.log(results)
}
test('29 steps: edit, persist, render, independently decode, reopen full backup', async ({ page }) => {
  const sources = fixtures()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('./')
  const id = (name: string) => page.getByTestId(name)
  const set = async (label: string, value: string) => {
    const field = page.getByLabel(label, { exact: true })
    await field.fill(value, { timeout: 5000 })
    await field.press('Enter')
  }
  await id('new-project').click()
  await id('resolution').selectOption('1280x720')
  await id('fps').selectOption('30')
  await id('project-name').fill('Prueba de aceptación')
  await id('create-project').click()
  await id('media-input').setInputFiles(sources)
  await id('add-a.webm').click({ timeout: 10000 })
  await id('add-b.webm').click()
  const first = id('clip-a.webm').first()
  const box = (await first.boundingBox())!,
    r = (await id('ruler').boundingBox())!
  await first.click()
  await page.mouse.click(box.x + box.width / 2, r.y + 10)
  await expect(page.locator('.transport output')).toHaveText('00:00:01:00')
  await id('tl-split').click()
  await expect(id('clip-a.webm')).toHaveCount(2)
  await id('clip-b.webm').click()
  await id('tl-earlier').click()
  await id('clip-a.webm').last().click()
  await set('Duración (s)', '0.8')
  await id('clip-b.webm').click()
  await page.locator('summary').filter({ hasText: 'Transiciones' }).click()
  await page.getByLabel('Entrada', { exact: true }).selectOption('cross')
  await expect(page.locator('.transport small')).toHaveText('00:00:03:09')
  await id('tl-track-add').click()
  await id('add-track-image').click()
  await page.keyboard.press('Home')
  await id('add-tile.png').click()
  await set('Duración (s)', '3')
  await set('Escala %', '20')
  await set('Posición X', '-400')
  await set('Posición Y', '-160')
  await page.getByTitle('Fotograma clave · Escala %', { exact: true }).click()
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('.transport output')).toHaveText('00:00:00:15')
  await set('Escala %', '35')
  await page.keyboard.press('Home')
  await id('add-title').click()
  await page.getByLabel('Texto', { exact: true }).fill('MOTION')
  await set('Duración (s)', '1.5')
  await id('add-signal.wav').click()
  await set('Volumen %', '50')
  await id('play').click()
  await expect(page.locator('.transport output')).not.toHaveText('00:00:00:00')
  await id('play').click()
  await id('save').click()
  await expect(id('status')).toHaveText('Guardado')
  await page.reload()
  await expect(page.locator('[data-clip]')).toHaveCount(6)
  await expect(page.locator('.monError')).toHaveCount(0)
  await id('export').click()
  await id('deliver-start').click()
  await expect(id('deliver-download')).toBeVisible({ timeout: 35000 })
  await page.screenshot({ path: join(root, 'rendered.png') })
  const ready = page.waitForEvent('download')
  await id('deliver-download').click()
  const out = join(root, 'acceptance.webm')
  await (await ready).saveAs(out)
  inspect(out)
  await page.keyboard.press('Escape')
  await id('project-menu').click()
  const project = page.waitForEvent('download', { timeout: 9000 })
  await id('full-backup').click()
  const backup = join(root, 'acceptance.motionstudio')
  await (await project).saveAs(backup)
  const url = page.url()
  await id('home').click()
  await id('new-project').waitFor()
  await id('project-input').setInputFiles(backup)
  await expect(page.locator('[data-clip]')).toHaveCount(6)
  expect(page.url()).not.toBe(url)
  await expect(page.locator('.asset')).toHaveCount(4)
  await page.locator('[data-testid="track-T1"] [data-clip]').click()
  const text = page.getByLabel('Texto', { exact: true })
  await expect(text).toHaveValue('MOTION')
  await text.fill('EDITABLE')
  await expect(text).toHaveValue('EDITABLE')
  await expect(id('status')).toHaveText('Guardado')
  expect(errors).toEqual([])
})
