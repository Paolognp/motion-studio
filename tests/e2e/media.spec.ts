import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
const asFile = (name: string, mimeType: string, text: string) => ({
  name,
  mimeType,
  buffer: Buffer.from(text),
})
test('SVG, captions, still at native size, second sequence and controlled failures', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const id = (s: string) => page.getByTestId(s)
  const pick = async (name: string, mime: string, data: string) =>
    id('media-input').setInputFiles(asFile(name, mime, data))
  await page.goto('./')
  await id('new-project').click()
  await id('resolution').selectOption('1280x720')
  await id('create-project').click()
  await id('export').click()
  await expect(id('deliver-start')).toBeDisabled()
  await page.keyboard.press('Escape')
  await pick('broken.mp4', 'video/mp4', 'not a video')
  await expect(page.locator('.toast')).toContainText('broken.mp4')
  await expect(page.locator('.asset')).toHaveCount(0)
  await pick('bad.svg', 'image/svg+xml', '<svg><script>throw Error()</script></svg>')
  await expect(page.locator('.toast')).toContainText('bad.svg')
  await pick(
    'ice.svg',
    'image/svg+xml',
    '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="72"><rect width="128" height="72" fill="#288a77"/></svg>',
  )
  await id('add-ice.svg.png').click()
  await expect(page.locator('[data-clip]')).toHaveCount(1)
  await pick(
    'captions.srt',
    'text/plain',
    '1\n00:00:00,000 --> 00:00:01,000\nAzul\n\n2\n00:00:02,000 --> 00:00:03,000\nFinal\n',
  )
  await expect(page.locator('.cue')).toHaveCount(2)
  await page.getByLabel('Estilo', { exact: true }).selectOption('highlight')
  await page.getByLabel('Texto', { exact: true }).fill('Texto nuevo')
  const got = page.waitForEvent('download')
  await page.getByText('↓ VTT', { exact: true }).click()
  expect(await readFile(await (await got).path(), 'utf8')).toContain(
    '00:00:00.000 --> 00:00:01.000\nTexto nuevo',
  )
  await id('project-menu').click()
  await page.getByText(/Congelar composición/).click()
  await expect(page.locator('[data-clip]')).toHaveCount(4)
  await id('ws-edit').click()
  await page.locator('.asset .thumb').last().click()
  await expect(page.locator('.source')).toContainText('1280 × 720')
  await page.getByTitle('Nueva secuencia', { exact: true }).click()
  await page.getByRole('dialog').getByText('Crear', { exact: true }).click()
  await expect(page.locator('[data-clip]')).toHaveCount(0)
  await page.getByTitle('Secuencia', { exact: true }).selectOption({ index: 0 })
  await expect(page.locator('[data-clip]')).toHaveCount(4)
  expect(errors).toEqual([])
})
