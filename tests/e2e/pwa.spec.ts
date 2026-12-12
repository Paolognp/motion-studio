import { expect, test } from '@playwright/test'
import { readdirSync, statSync } from 'node:fs'
import { resolve } from 'node:path'

test('PWA caches only the app, recovers an edit offline and caches FFmpeg on demand', async ({
  page,
  context,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  const id = (name: string) => page.getByTestId(name)
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  const assets = async () =>
    page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready
      const names = (await caches.keys()).filter((name) => name.startsWith('ms-' + reg.scope))
      const requests = await Promise.all(names.map(async (name) => (await caches.open(name)).keys()))
      return {
        scope: new URL(reg.scope).pathname,
        names,
        files: requests
          .flat()
          .map((r) => (r.url.startsWith(reg.scope) ? r.url.slice(reg.scope.length) : r.url))
          .sort(),
      }
    })
  const app = readdirSync('dist', { recursive: true, encoding: 'utf8' })
    .filter(
      (name) =>
        name !== 'sw.js' &&
        statSync(resolve('dist', name)).isFile() &&
        /\.(html|js|css|woff2|svg|png|webmanifest)$/.test(name),
    )
    .map((f) => f.replaceAll('\\', '/'))
    .filter((f) => f !== 'licenses/ffmpeg/index.html')
    .sort()
  const installed = await assets()
  expect(installed.scope).toBe('/motion-studio/')
  expect(installed.names).toHaveLength(1)
  expect(installed.files).toEqual(app)
  expect(installed.files).toContain('manifest.webmanifest')
  expect(installed.files).not.toContain('wasm/ffmpeg-core.wasm')
  await id('new-project').click()
  await id('project-name').fill('Offline test')
  await id('resolution').selectOption('1280x720')
  await id('create-project').click()
  const file = 'benchmark-vp8-opus.webm'
  await id('media-input').setInputFiles(resolve('docs', 'evidence', file))
  await id('add-' + file).click()
  await id('save').click()
  await expect(id('status')).toHaveText('Guardado')
  expect((await assets()).files).toEqual(app)
  // In Chromium an activated service worker can retain an independent
  // network context. Block its WASM cache miss explicitly as well.
  await context.route('**/wasm/ffmpeg-core.wasm', (route) => route.abort('internetdisconnected'))
  await context.setOffline(true)
  await page.reload()
  await expect(id('clip-' + file)).toBeVisible()
  await expect(page.locator('.asset')).toHaveCount(1)
  await expect(page.locator('.monError')).toHaveCount(0)
  await id('home').click()
  await expect(id('new-project')).toBeVisible()
  await page.reload()
  await page
    .locator('.hm-project')
    .getByRole('button', { name: /Offline test/ })
    .click()
  await expect(id('clip-' + file)).toBeVisible()
  await id('export').click()
  await id('deliver-start').click()
  await expect(id('deliver-download')).toBeVisible({ timeout: 30000 })
  await page.keyboard.press('Escape')
  const tools = page.locator('.ms-tools')
  async function extract() {
    await click('Media Tools')
    await click('Fotograma')
    await click('Procesar')
  }
  await extract()
  await expect(tools.getByRole('alert')).toBeVisible({ timeout: 15000 })
  await click('Cerrar')
  expect((await assets()).files).toEqual(app)
  await context.unroute('**/wasm/ffmpeg-core.wasm')
  await context.setOffline(false)
  await extract()
  await expect(tools.locator('.mt-status')).toContainText('320 × 180', { timeout: 30000 })
  await expect(tools.locator('.mt-status')).toContainText('png')
  await click('Cerrar')
  const withWasm = [...app, 'wasm/ffmpeg-core.wasm'].sort()
  await expect.poll(async () => (await assets()).files).toEqual(withWasm)
  // In Chromium an activated service worker can retain an independent
  // network context. Block its WASM cache miss explicitly as well.
  await context.route('**/wasm/ffmpeg-core.wasm', (route) => route.abort('internetdisconnected'))
  await context.setOffline(true)
  await page.reload()
  await extract()
  await expect(tools.locator('.mt-status')).toContainText('320 × 180', { timeout: 30000 })
  await expect(tools.locator('.mt-status')).toContainText('png')
  expect((await assets()).files).toEqual(withWasm)
  expect(errors).toEqual([])
})
