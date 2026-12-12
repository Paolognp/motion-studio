import { test, expect, type Page, type Locator } from '@playwright/test'

// Explicit pointer events exercise hit testing, drag preview and commit. Convert
// frame deltas to pixels using the displayed duration of the current clip.
async function bounds(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw Error('Timeline target is outside the mounted viewport')
  return box
}
async function drag(page: Page, target: Locator, dx: number, dy = 0) {
  const box = await bounds(target)
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + dx, y + dy, { steps: 8 })
  await page.mouse.up()
}
async function start(page: Page) {
  await page.goto('./')
  await page.getByTestId('new-project').click()
  await page.getByTestId('resolution').selectOption('1280x720')
  await page.getByTestId('fps').selectOption('30')
  await page.getByTestId('create-project').click()
  await expect(page.getByTestId('timeline')).toBeVisible()
}
test('trim, reorder, roll, slide, ripple, grouping, track movement and recovery', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await start(page)
  const byId = (id: string) => page.getByTestId(id)
  const clips = page.locator('[data-clip]')
  await byId('add-title').click()
  await expect(clips).toHaveCount(1)
  await page.keyboard.press('Control+d')
  await expect(clips).toHaveCount(2)
  await byId('tl-dupe').click()
  await expect(clips).toHaveCount(3)
  const ids = await clips.evaluateAll((list) => list.map((el) => el.getAttribute('data-clip')))
  const [a, b, c] = ids.map((id) => page.locator('[data-clip="' + id + '"]'))
  const scale = (await bounds(a)).width / 90
  await byId('tl-snap').click()
  await drag(page, a.getByTestId('trim-left'), 15 * scale)
  await expect(a).toHaveAttribute('title', /00:00:00:15 → 00:00:03:00/)
  await byId('tl-later').click()
  await expect(b).toHaveAttribute('title', /00:00:00:15 → 00:00:03:15/)
  await expect(a).toHaveAttribute('title', /00:00:03:15 → 00:00:06:00/)
  await byId('tl-tool-roll').click()
  await drag(page, a.getByTestId('trim-left'), 10 * scale)
  await expect(a).toHaveAttribute('title', /00:00:03:25 → 00:00:06:00/)
  await expect(b).toHaveAttribute('title', /00:00:00:15 → 00:00:03:25/)
  await byId('tl-tool-slide').click()
  await drag(page, a, 5 * scale)
  await expect(a).toHaveAttribute('title', /00:00:04:00 → 00:00:06:05/)
  await expect(c).toHaveAttribute('title', /00:00:06:05 → 00:00:09:00/)
  await byId('tl-tool-ripple').click()
  await drag(page, a.getByTestId('trim-right'), -8 * scale)
  await expect(c).toHaveAttribute('title', /00:00:05:27 → 00:00:08:22/)
  await page.keyboard.press('v')
  await a.click()
  await b.click({ modifiers: ['Shift'] })
  await page.keyboard.press('Control+g')
  await a.click()
  await expect(page.locator('[data-clip][aria-pressed=true]')).toHaveCount(2)
  const dy = (await bounds(byId('track-V2'))).y - (await bounds(byId('track-T1'))).y
  await drag(page, a, 0, dy)
  await expect(byId('track-V2').locator('[data-clip]')).toHaveCount(2)
  await page.keyboard.press('b')
  await c.click()
  await expect(clips).toHaveCount(4)
  await byId('undo').click()
  await expect(clips).toHaveCount(3)
  await page.keyboard.press('v')
  await page.keyboard.press('m')
  await expect(byId('ruler').locator('button')).toHaveCount(1)
  await byId('tl-track-add').click()
  await byId('add-track-video').click()
  await expect(byId('track-V3')).toBeVisible()
  await byId('save').click()
  await expect(byId('status')).toHaveClass(/saved/)
  await page.reload()
  await expect(byId('track-V3')).toBeVisible()
  await expect(a).toHaveAttribute('title', /00:00:04:00 → 00:00:05:27/)
  await expect(byId('ruler').locator('button')).toHaveCount(1)
  await expect(byId('track-V2').locator('[data-clip]')).toHaveCount(2)
  expect(errors).toEqual([])
})

test('asset drag, track lock, duplicate and ripple delete', async ({ page }) => {
  await start(page)
  const byId = (id: string) => page.getByTestId(id)
  // Generate the PNG locally from a real canvas rather than downloading a fixture.
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 32
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#2084ff'
    ctx.fillRect(0, 0, 64, 32)
    return canvas.toDataURL().split(',')[1]
  })
  await byId('media-input').setInputFiles({
    name: 'tile.png',
    mimeType: 'image/png',
    buffer: Buffer.from(png, 'base64'),
  })
  await byId('asset-tile.png').dragTo(byId('track-V1').locator('.tl-lane'), {
    targetPosition: { x: 1, y: 25 },
  })
  const clips = byId('track-V1').locator('[data-clip]')
  await expect(clips).toHaveCount(1)
  const lock = byId('track-V1').locator('.tl-track-actions button').first()
  await lock.click()
  await page.keyboard.press('Delete')
  await expect(clips).toHaveCount(1)
  await expect(byId('tl-delete')).toBeDisabled()
  await lock.click()
  await clips.first().click()
  await page.keyboard.press('Control+d')
  await expect(clips).toHaveCount(2)
  await clips.first().click()
  await page.keyboard.press('Shift+Delete')
  await expect(clips).toHaveCount(1)
  await expect(clips).toHaveAttribute('title', /00:00:00:00 →/)
  const width = (await bounds(clips)).width
  await byId('tl-zoom-in').click()
  expect((await bounds(clips)).width).toBeGreaterThan(width)
})
