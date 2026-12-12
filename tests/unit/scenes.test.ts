import { expect, test } from 'vitest'
import { detectScenes, sceneDifference, sceneTimes, sceneFrameLimit } from '../../src/core/scenes'

test('scene metric is normalized and independent of alpha', () => {
  const a = new Uint8ClampedArray([0, 0, 0, 255, 0, 0, 0, 255])
  const b = new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 0])
  expect(sceneDifference(a, b)).toBe(0.5)
  expect(sceneDifference(a, a)).toBe(0)
  expect(() => sceneDifference(a, b.slice(0, 4))).toThrow()
})
test('timestamps include nonzero first PTS, offset and speed', () => {
  const times = [...sceneTimes({ duration: 3, start: 70, offset: 15, speed: 2 }, 30, 2)]
  expect(times).toHaveLength(3)
  expect(times[0]).toBeCloseTo(2.500501, 6)
  expect(times[2] - times[0]).toBeCloseTo(4 / 30, 6)
})
test('reject unusable ranges or prior cancellation without opening a decoder', async () => {
  const c = { duration: sceneFrameLimit + 1, start: 0, offset: 0, speed: 1 }
  const ctrl = new AbortController()
  await expect(detectScenes(new Blob(), c, 30, 0.24, ctrl.signal)).rejects.toThrow(RangeError)
  ctrl.abort()
  await expect(detectScenes(new Blob(), { ...c, duration: 30 }, 30, 0.24, ctrl.signal)).rejects.toMatchObject(
    { name: 'AbortError' },
  )
})
