import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function startWithImage(page: Page) {
  const get = (id: string) => page.getByTestId(id)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./')
  await get('new-project').click()
  await get('project-name').fill('Archive test')
  await get('resolution').selectOption('1280x720')
  await get('create-project').click()
  const color = [37, 202, 143]
  const base64 = await page.evaluate((rgb) => {
    const canvas = document.createElement('canvas')
    canvas.width = 160
    canvas.height = 90
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = 'rgb(' + rgb.join(',') + ')'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    return canvas.toDataURL().split(',')[1]
  }, color)
  const original = { name: 'mint.png', buffer: Buffer.from(base64, 'base64'), mimeType: 'image/png' }
  const center = () =>
    get('program').evaluate((el) => {
      const c = el as HTMLCanvasElement
      return Array.from(c.getContext('2d')!.getImageData(c.width / 2, c.height / 2, 1, 1).data).slice(0, 3)
    })
  await get('media-input').setInputFiles(original)
  await get('add-mint.png').click()
  await expect.poll(center).toEqual(color)
  return { get, errors, color, center, original }
}

test('light project keeps edits, relinks a missing original and survives reload', async ({ page }) => {
  const { get, errors, color, center, original } = await startWithImage(page)
  await page.keyboard.press('Control+d')
  await expect(get('clip-mint.png')).toHaveCount(2)
  const project = page.url().split('#')[1]
  await page.locator('button.projectName').click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: /Proyecto ligero|Light project/ }).click()
  const lite = await download
  expect(lite.suggestedFilename()).toBe('Archive test-lite.motionstudio')
  const buffer = await readFile(await lite.path())
  expect(buffer.subarray(0, 8).toString()).toBe('MOTION1\n')
  expect(buffer.length).toBe(12 + buffer.readUInt32LE(8))
  const manifest = JSON.parse(buffer.subarray(12).toString())
  expect(manifest.complete).toEqual(false)
  expect(manifest.entries).toEqual([])
  expect(manifest.project.assets[0].name).toBe(original.name)
  expect(manifest.project.id).toBe(project)
  await get('home').click()
  await expect(get('new-project')).toBeVisible()
  await get('project-input').setInputFiles({
    name: lite.suggestedFilename(),
    buffer,
    mimeType: 'application/octet-stream',
  })
  await expect(get('clip-mint.png')).toHaveCount(2)
  expect(page.url().split('#')[1]).not.toBe(project)
  await expect(get('asset-mint.png')).toContainText(/Falta|Missing/)
  // The model is editable even with missing bytes. Rebind the one asset,
  // verify the program pixels and both references, then reopen from IndexedDB.
  const chooser = page.waitForEvent('filechooser')
  await get('add-mint.png').click()
  await (await chooser).setFiles(original)
  await expect(get('asset-mint.png')).not.toContainText(/Falta|Missing/)
  await expect.poll(center).toEqual(color)
  await page.keyboard.press('End')
  await expect.poll(center).toEqual(color)
  await get('save').click()
  await expect(get('status')).toHaveClass(/saved/)
  await page.reload()
  await expect(get('clip-mint.png')).toHaveCount(2)
  await expect.poll(center).toEqual(color)
  await get('clip-mint.png').last().click()
  await page.keyboard.press('Delete')
  await expect(get('clip-mint.png')).toHaveCount(1)
  expect(errors).toEqual([])
})

test('manual version restores deleted source and associated clip after a full reload', async ({ page }) => {
  const { get, errors, color, center } = await startWithImage(page)
  await get('save').click()
  await expect(get('status')).toHaveClass(/saved/)
  let question = ''
  page.once('dialog', async (dialog) => {
    question = dialog.message()
    await dialog.accept()
  })
  await get('asset-mint.png')
    .getByTitle(/Quitar|Remove/)
    .click()
  await expect(get('clip-mint.png')).toHaveCount(0)
  expect(question).toContain('mint.png')
  expect(question).toContain('1 clip')
  await expect(get('status')).toHaveClass(/saved/)
  await page.reload()
  await expect(get('timeline')).toBeVisible()
  await expect(get('asset-mint.png')).toHaveCount(0)
  await page.getByRole('button', { name: /^Historial$|^History$/ }).click()
  await page
    .getByRole('button', { name: /Manual/ })
    .first()
    .click()
  await expect(get('clip-mint.png')).toHaveCount(1)
  await expect(get('asset-mint.png')).not.toContainText(/Falta|Missing/)
  await expect.poll(center).toEqual(color)
  await get('undo').click()
  await expect(get('clip-mint.png')).toHaveCount(0)
  await page.keyboard.press('Control+Shift+z')
  await expect(get('clip-mint.png')).toHaveCount(1)
  await expect.poll(center).toEqual(color)
  expect(errors).toEqual([])
})
