import { test, expect } from '@playwright/test'
import { execFileSync, spawnSync } from 'node:child_process'

test('local WASM conversion, proxy generation, persistence, download and removal', async ({
  page,
}, testInfo) => {
  test.skip(
    ['ffmpeg', 'ffprobe'].some((binary) => spawnSync(binary, ['-version']).status !== 0),
    'Native FFmpeg and FFprobe are needed to generate and verify media.',
  )
  const original = testInfo.outputPath('source.webm')
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'testsrc2=s=1280x720:r=30:d=1',
    '-c:v',
    'libvpx',
    '-deadline',
    'realtime',
    '-cpu-used',
    '8',
    '-threads',
    '2',
    '-b:v',
    '2M',
    '-y',
    original,
  ])
  const errors: string[] = []
  const urls: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (req) => urls.push(req.url()))
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  await page.goto('./')
  await click('Convertir archivos')
  const tools = page.locator('.ms-tools')
  await tools.locator('input[type=file]').setInputFiles(original)
  await click('Fotograma')
  await click('Procesar')
  await expect(tools.locator('.mt-status')).toContainText('1280 × 720', { timeout: 25000 })
  await expect(tools.locator('.mt-status')).toContainText('png')
  await click('Cerrar')
  await page.getByTestId('new-project').click()
  await page.getByTestId('project-name').fill('Proxy test')
  await page.getByTestId('resolution').selectOption('1280x720')
  await page.getByTestId('create-project').click()
  await page.getByTestId('media-input').setInputFiles(original)
  await page.getByTestId('add-source.webm').click()
  await click('Media Tools')
  await click('Proxies de video')
  await click('Crear proxy')
  await expect(tools.locator('.mt-proxy')).toContainText('640 × 360', { timeout: 30000 })
  const download = page.waitForEvent('download')
  await tools.getByRole('link', { name: 'Descargar' }).click()
  const path = await (await download).path()
  const result = JSON.parse(
    execFileSync(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'stream=width,height,codec_name,avg_frame_rate:format=duration',
        '-of',
        'json',
        path,
      ],
      { encoding: 'utf8' },
    ),
  )
  expect(result.streams).toHaveLength(1)
  expect(result.streams[0]).toMatchObject({
    codec_name: 'vp8',
    width: 640,
    height: 360,
    avg_frame_rate: '30/1',
  })
  expect(Number(result.format.duration)).toBeCloseTo(1, 2)
  await click('Cerrar')
  await page.getByTestId('save').click()
  await expect(page.getByTestId('status')).toHaveText('Guardado')
  await page.reload()
  await click('Media Tools')
  await click('Proxies de video')
  await expect(tools.locator('.mt-proxy')).toContainText('640 × 360')
  await click('Quitar proxy')
  await expect(tools.locator('.mt-proxy')).toHaveCount(0)
  expect(urls.some((url) => url.includes('/motion-studio/wasm/ffmpeg-core.wasm'))).toBe(true)
  expect(errors).toEqual([])
})
