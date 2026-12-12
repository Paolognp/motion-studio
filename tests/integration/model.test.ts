import { it, expect } from 'vitest'
import { makeClip, makeProject, makeSequence, sequence, lengthOf } from '../../src/core/model'
import { split, trim, retime } from '../../src/core/timeline'
import { upsert, valueAt } from '../../src/core/keys'
import { pack, unpack, validate } from '../../src/core/format'
import { defaultSettings, preflight } from '../../src/core/export'
it('two sequences, animated cuts and composition settings survive the native archive', async () => {
  const p = makeProject('Planes')
  const s = sequence(p),
    t = s.tracks[0],
    c = makeClip('text', 'Lima', 0, 300)
  c.keys = upsert(c, 'opacity', 0, 0)
  c.keys = upsert(c, 'opacity', 200, 1)
  t.clips.push(c)
  const r = split(t, c.id, 120)!
  expect(valueAt(r, 'opacity', 0)).toBeCloseTo(0.6)
  expect(trim(r, 'right', -30, Infinity)).toBe(true)
  p.sequences.push(makeSequence('B', 720, 1280, 25))
  const other = await unpack(await pack(p, new Map()))
  expect(other.p.sequences).toEqual(p.sequences)
  expect(lengthOf(sequence(other.p))).toBe(270)
  expect(defaultSettings(s).to).toBe(270)
  expect(preflight(p, s, new Map(), defaultSettings(s))).toMatchObject({
    video: true,
    audio: false,
    seconds: 9,
  })
  expect(retime(c, 2, Infinity)).toBe(false)
})
it('rejects unrecognized filters, invalid clip and excessive output budgets', () => {
  const p = makeProject('Limit')
  const s = sequence(p),
    c = makeClip('graphic', 'shape', 0, 0)
  s.tracks[1].clips.push(c)
  expect(() => validate(p)).toThrow()
  c.duration = 30
  c.effects = [{ id: 'fx', type: 'unknown', value: 12, enabled: true }]
  expect(() => validate(p)).toThrow()
  c.effects = []
  c.duration = 240000
  expect(() => preflight(p, s, new Map(), defaultSettings(s))).toThrow()
})
