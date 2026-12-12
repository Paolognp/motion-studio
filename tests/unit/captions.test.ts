import { expect, it } from 'vitest'
import { readCaptions, writeCaptions } from '../../src/core/captions'
import { makeSequence } from '../../src/core/model'
it('SRT → VTT → frame-accurate cue', () => {
  const s = makeSequence('A')
  const a = readCaptions('1\r\n00:00:01,000 --> 00:00:02,500\r\nHola\r\nLima', s)
  expect(a[0]).toMatchObject({ text: 'Hola\nLima', start: 30, duration: 45 })
  expect(readCaptions(writeCaptions(a, 30, true), s)[0]).toMatchObject({ start: 30, duration: 45 })
  expect(() => readCaptions('1\n00:00:00,000 --> 00:00:00,000\nX', s)).toThrow()
})
