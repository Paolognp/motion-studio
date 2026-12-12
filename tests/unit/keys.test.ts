import { describe, it, expect } from 'vitest'
import { ease, upsert, valueAt } from '../../src/core/keys'
import { makeEffect, effects } from '../../src/core/effects'
import { makeClip } from '../../src/core/model'
import { transitionAt } from '../../src/core/composition'

describe('Property animation', () => {
  it('clamps endpoints, uses local frames and interpolates at fractional times', () => {
    const c = makeClip('text', 'A', 100, 30)
    expect(valueAt(c, 'scale', 8)).toBe(1)
    c.keys = upsert(c, 'scale', 20, 3)
    c.keys = upsert(c, 'scale', 10, 1)
    expect(valueAt(c, 'scale', 0)).toBe(1)
    expect(valueAt(c, 'scale', 10)).toBe(1)
    expect(valueAt(c, 'scale', 12.5)).toBe(1.5)
    expect(valueAt(c, 'scale', 30)).toBe(3)
  })
  it('replaces the key at the same coordinate and preserves identity', () => {
    const c = makeClip('text', 'B', 0, 10)
    c.keys = upsert(c, 'x', 0, 0, 'hold')
    const copy = c.keys[0]
    c.keys = upsert(c, 'x', -8, 3)
    c.keys = upsert(c, 'x', 100, 40)
    expect(c.keys).toHaveLength(2)
    expect(c.keys[0].id).toBe(copy.id)
    expect(c.keys[1].frame).toBe(9)
    expect(valueAt(c, 'x', 8.99)).toBe(3)
    expect(valueAt(c, 'x', 9)).toBe(40)
    expect(copy.value).toBe(0)
  })
  it('keeps interpolation invariant across key order and unrelated channels', () => {
    const c = makeClip('video', 'C', 10, 90)
    const fx = makeEffect('sepia')
    c.effects.push(fx)
    const prop = 'fx:' + fx.id
    expect(valueAt(c, prop, 0)).toBe(fx.value)
    c.keys = upsert(c, prop, 4, 0, 'in')
    c.keys = upsert(c, 'volume', 20, 0.5)
    c.keys = upsert(c, prop, 12, 1).reverse()
    expect(valueAt(c, prop, 8)).toBe(0.25)
    expect(valueAt(c, 'volume', 0)).toBe(0.5)
    expect(valueAt(c, 'pan', 30)).toBe(0)
    expect(valueAt(c, 'other', 0, 7)).toBe(7)
  })
  it('supports normalized easing', () => {
    expect(ease('out', 0.5)).toBe(0.75)
    expect(ease('smooth', 0.25)).toBe(0.15625)
    expect(ease('hold', 1)).toBe(1)
    expect(ease('in', -1)).toBe(0)
    expect(ease('linear', 1.5)).toBe(1)
  })
})

describe('Screen-space transitions and effects', () => {
  it('fades in only the incoming clip on a cross dissolve', () => {
    const c = makeClip('image', 'D', 120, 150)
    c.transition = { type: 'cross', frames: 30, ease: 'linear' }
    expect(transitionAt(c, 0).opacity).toBe(0)
    expect(transitionAt(c, 15).opacity).toBe(0.5)
    expect(transitionAt(c, 30).opacity).toBe(1)
  })
  it('uses the last visible frame as a fade-out endpoint', () => {
    const c = makeClip('text', 'E', 0, 100)
    c.out = { type: 'fade', frames: 12, ease: 'linear' }
    expect(transitionAt(c, 87).opacity).toBe(1)
    expect(transitionAt(c, 93).opacity).toBe(0.5)
    expect(transitionAt(c, 99).opacity).toBe(0)
  })
  it('uses separate directions for entrance and exit', () => {
    const c = makeClip('text', 'F', 0, 100)
    c.out = c.transition = { type: 'left', frames: 10, ease: 'linear' }
    expect(transitionAt(c, 5).x).toBe(0.5)
    expect(transitionAt(c, 94).x).toBe(-0.5)
    c.transition = { type: 'wipe', frames: 10, ease: 'in' }
    expect(transitionAt(c, 5).wipe).toBe(0.25)
  })
  it('registers only effects whose defaults fall inside the range', () => {
    for (const [name, def] of Object.entries(effects)) {
      const e = makeEffect(name)
      expect(e.value).toBeGreaterThanOrEqual(def.min)
      expect(e.value).toBeLessThanOrEqual(def.max)
      expect(e.enabled).toBe(true)
      expect(makeEffect(name).id).not.toBe(e.id)
    }
  })
})
