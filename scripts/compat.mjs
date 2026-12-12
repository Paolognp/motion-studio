// Run after building. The local preview uses /motion-studio/ and no COOP/COEP.
import { firefox, webkit, chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import './serve.mjs'
const folder = 'tests/generated'
mkdirSync(folder, { recursive: true })
for (const engine of process.argv.slice(2).length
  ? process.argv.slice(2)
  : ['chromium', 'firefox', 'webkit']) {
  const result = { engine }
  let browser
  try {
    const executablePath = process.env[engine.toUpperCase() + '_PATH']
    if ((engine === 'chrome' || engine === 'edge') && !executablePath)
      throw Error('Set ' + engine.toUpperCase() + '_PATH to the installed browser executable.')
    browser = await { webkit, firefox, chromium, chrome: chromium, edge: chromium }[engine].launch({
      executablePath,
      headless: true,
    })
    result.version = browser.version()
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    page.setDefaultTimeout(12000)
    result.errors = []
    page.on('pageerror', (e) => result.errors.push(e.message.slice(0, 240)))
    await page.goto('http://127.0.0.1:4231/motion-studio/')
    const id = (n) => page.getByTestId(n)
    await id('new-project').waitFor()
    result.home = true
    result.apis = await page.evaluate(() =>
      Object.fromEntries(
        [
          'VideoEncoder',
          'AudioEncoder',
          'VideoDecoder',
          'AudioDecoder',
          'WebAssembly',
          'indexedDB',
          'AudioContext',
          'OffscreenCanvas',
          'SharedArrayBuffer',
        ].map((n) => [n, n in window]),
      ),
    )
    await id('demo-project').click()
    await id('program').waitFor()
    result.demo = true
    await id('save').click()
    result.saved = await page
      .locator('.saveState.saved')
      .waitFor({ state: 'attached', timeout: 3000 })
      .then(() => true)
      .catch(() => false)
    if (!result.saved) result.storeError = await page.locator('.toast').allTextContents()
    if (result.saved) await page.reload()
    await id('program').waitFor()
    result.clips = await page.locator('[data-clip]').count()
    await id('play').click()
    await page
      .waitForFunction(() => document.querySelector('.transport output')?.textContent > '00:00:00:15', null, {
        timeout: 4000,
      })
      .then(() => (result.playback = true))
      .catch(async () => {
        result.playback = false
        result.notice = await page.locator('.toast').allTextContents()
      })
    result.notice = await page.locator('.toast').allTextContents()
    await id('export').click()
    await page.locator('.deliver').getByLabel('Fin exclusivo').fill('30')
    for (const f of ['webm', 'wav']) {
      await id('deliver-format').selectOption(f)
      await page.waitForTimeout(450)
      if (await id('deliver-start').isDisabled()) {
        result[f] = await page.locator('.deliver [role=status]').first().textContent()
        continue
      }
      await id('deliver-start').click()
      const job = page.locator('.dl-job').last()
      await job
        .locator('[data-testid=deliver-download]')
        .or(job.locator('[role=alert]'))
        .waitFor({ timeout: 24000 })
      const saved = page.waitForEvent('download')
      await job.getByTestId('deliver-download').click()
      const out = folder + '/' + engine + '.' + f
      await (await saved).saveAs(out)
      execFileSync('ffmpeg', ['-v', 'error', '-xerror', '-i', out, '-f', 'null', '-'])
      result[f] = JSON.parse(
        execFileSync('ffprobe', [
          '-v',
          'error',
          '-count_frames',
          '-show_entries',
          'stream=width,height,codec_name,nb_read_frames:format=duration',
          '-of',
          'json',
          out,
        ]),
      )
    }
  } catch (e) {
    result.error = e.message.slice(-500)
  } finally {
    await browser?.close()
  }
  console.log(JSON.stringify(result))
}
process.exit()
