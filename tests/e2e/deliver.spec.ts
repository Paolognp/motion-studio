import { expect, test } from '@playwright/test'

test('queue snapshots, preset, cancellation, retry and playback outside the editor', async ({
  page,
  context,
}) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  const id = (name: string) => page.getByTestId(name)
  await page.goto('./')
  await id('new-project').click()
  await id('project-name').fill('Render queue')
  await id('resolution').selectOption('1280x720')
  await id('create-project').click()
  await id('add-title').click()
  await id('export').click()
  const panel = page.locator('.deliver')
  const queue = panel.locator('.dl-job')
  await panel.getByLabel('Primer fotograma').fill('5')
  await panel.getByLabel('Fin exclusivo').fill('4')
  await expect(id('deliver-start')).toBeDisabled()
  await expect(panel.getByRole('status')).toContainText('intervalo')
  await panel.getByLabel('Fin exclusivo').fill('20')
  page.once('dialog', (d) => d.accept('Test preset'))
  await panel.getByTitle('Guardar preajuste').click()
  await expect(panel.getByTitle('Eliminar preajuste')).toBeVisible()
  await panel.getByText('Añadir a cola').click()
  await panel.getByLabel('Fin exclusivo').fill('35')
  await panel.getByText('Añadir a cola').click()
  await expect(queue).toHaveCount(2)
  await queue.first().getByText('Cancelar').click()
  await expect(queue.first()).toHaveAttribute('data-status', 'cancelled')
  await queue.first().getByText('Reintentar').click()
  await expect(queue.first()).toHaveAttribute('data-status', 'completed', { timeout: 20000 })
  await expect(queue.last()).toHaveAttribute('data-status', 'completed', { timeout: 20000 })
  await expect(queue.first()).toContainText('15 fotogramas')
  await expect(queue.last()).toContainText('30 fotogramas')
  const download = page.waitForEvent('download')
  await id('deliver-download').first().click()
  const saved = await download
  expect(saved.suggestedFilename()).toBe('Render queue.webm')
  const player = await context.newPage()
  await player.setContent('<input type=file><video muted playsinline></video>')
  await player.locator('input').setInputFiles(await saved.path())
  const report = await player.evaluate(async () => {
    const file = document.querySelector('input')!.files![0]
    const video = document.querySelector('video')!
    const url = URL.createObjectURL(file)
    try {
      video.src = url
      await video.play()
      const stopped = new Promise<void>((resolve, reject) => {
        video.onended = () => resolve()
        video.onerror = () => reject(video.error)
      })
      if (!video.ended) await stopped
      return { duration: video.duration, width: video.videoWidth, height: video.videoHeight }
    } finally {
      URL.revokeObjectURL(url)
    }
  })
  expect(report.width).toBe(1280)
  expect(report.height).toBe(720)
  expect(report.duration).toBeCloseTo(0.5, 2)
  await player.close()
  await queue.first().getByTitle('Retirar').click()
  await expect(queue).toHaveCount(1)
  await page.keyboard.press('Escape')
  await id('save').click()
  await expect(id('status')).toHaveText('Guardado')
  await page.reload()
  await id('export').click()
  await panel.locator('.dl-presets select').selectOption({ label: 'Test preset' })
  await panel.getByTitle('Eliminar preajuste').click()
  await expect(queue).toHaveCount(0)
  expect(errors).toEqual([])
})
