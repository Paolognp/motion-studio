import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

// One second at 440 Hz, one second of silence, one second at 720 Hz. Mono 48 kHz.
function tone() {
  const hz = 48000
  const size = 3 * hz * 2
  const buffer = Buffer.alloc(44 + size)
  buffer.write('RIFF')
  buffer.writeUInt32LE(36 + size, 4)
  buffer.write('WAVEfmt ', 8)
  buffer.writeUInt32LE(16, 16)
  buffer.writeUInt16LE(1, 20)
  buffer.writeUInt16LE(1, 22)
  buffer.writeUInt32LE(hz, 24)
  buffer.writeUInt32LE(hz * 2, 28)
  buffer.writeUInt16LE(2, 32)
  buffer.writeUInt16LE(16, 34)
  buffer.write('data', 36)
  buffer.writeUInt32LE(size, 40)
  for (let i = 0; i < 3 * hz; i++) {
    const freq = i < hz ? 440 : i >= 2 * hz ? 720 : 0
    buffer.writeInt16LE(Math.round(16384 * Math.sin((2 * Math.PI * freq * i) / hz)), 44 + i * 2)
  }
  return { name: 'tone.wav', mimeType: 'audio/wav', buffer }
}

test('PCM analysis, meters, mixer, save, reload and measured WAV download', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('./')
  const byId = (id: string) => page.getByTestId(id)
  await byId('new-project').click()
  await byId('project-name').fill('Audio test')
  await byId('resolution').selectOption('1280x720')
  await byId('create-project').click()
  await byId('media-input').setInputFiles(tone())
  await byId('add-tone.wav').click()
  await expect(byId('clip-tone.wav').locator('canvas')).toHaveCount(1)
  await byId('ws-audio').click()
  const mixer = page.locator('.ms-mixer')
  await mixer.getByRole('button', { name: 'Pico a −3 dBFS' }).click()
  await expect(page.getByLabel('Volumen %', { exact: true })).toHaveValue(/^141\.5/)
  await mixer.getByRole('button', { name: 'Marcar silencios' }).click()
  await expect(byId('ruler').getByTitle(/^Silencio/)).toHaveCount(1)
  await mixer.getByRole('button', { name: 'Marcar silencios' }).click()
  await expect(byId('ruler').getByTitle(/^Silencio/)).toHaveCount(1)
  const solo = mixer.getByRole('button', { name: 'Solo · A1' })
  const mute = mixer.getByRole('button', { name: 'Silenciar · A1' })
  const limit = mixer.getByRole('button', { name: 'Limitador' })
  const volume = mixer.getByLabel('Master · Volumen', { exact: true })
  await solo.click()
  await mute.click()
  await expect(mute).toHaveAttribute('aria-pressed', 'true')
  await mute.click()
  await limit.click()
  await volume.press('ArrowLeft')
  await expect(volume).toHaveValue('0.99')
  await byId('play').click()
  const peak = mixer.getByRole('meter', { name: 'Pico · Master' })
  await expect
    .poll(async () => Number(await peak.getAttribute('aria-valuenow')), { intervals: [60, 100, 100] })
    .toBeGreaterThan(-4)
  await byId('play').click()
  await byId('save').click()
  await expect(byId('status')).toHaveText('Guardado')
  await page.reload()
  await byId('ws-audio').click()
  await expect(volume).toHaveValue('0.99')
  await expect(solo).toHaveAttribute('aria-pressed', 'true')
  await expect(limit).toHaveAttribute('aria-pressed', 'true')
  await expect(byId('ruler').getByTitle(/^Silencio/)).toHaveCount(1)
  await byId('export').click()
  await byId('deliver-format').selectOption('wav')
  await byId('deliver-start').click()
  const downloading = page.waitForEvent('download')
  await byId('deliver-download').click()
  const wav = await readFile(await (await downloading).path())
  expect(wav.toString('ascii', 0, 4)).toBe('RIFF')
  expect(wav.toString('ascii', 8, 12)).toBe('WAVE')
  expect(wav.readUInt16LE(22)).toBe(2)
  expect(wav.readUInt32LE(24)).toBe(48000)
  expect(wav.length).toBe(44 + 48000 * 3 * 4)
  function measure(second: number, ch: number) {
    let max = 0,
      cycles = 0,
      last = 0
    for (let i = second * 48000; i < (second + 1) * 48000; i++) {
      const x = wav.readInt16LE(44 + i * 4 + 2 * ch)
      if (x >= 0 && last < 0) cycles++
      max = Math.max(max, Math.abs(x))
      last = x
    }
    return { peak: max / 32768, cycles }
  }
  for (const ch of [0, 1]) {
    const target = 0.99 * 10 ** (-3 / 20)
    expect(measure(0, ch).peak).toBeCloseTo(target, 3)
    expect(measure(1, ch).peak).toBe(0)
    expect(measure(2, ch).peak).toBeCloseTo(target, 3)
    expect(Math.abs(measure(0, ch).cycles - 440)).toBeLessThanOrEqual(1)
    expect(Math.abs(measure(2, ch).cycles - 720)).toBeLessThanOrEqual(1)
  }
  expect(errors).toEqual([])
})
