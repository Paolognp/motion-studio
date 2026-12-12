import { describe, it, expect } from 'vitest'
import {
  clipOf,
  end,
  lengthOf,
  makeClip,
  makeSequence,
  tc,
  type Asset,
  type Clip,
} from '../../src/core/model'
import { valueAt } from '../../src/core/keys'
import {
  applyGesture,
  closeGaps,
  copyClips,
  crossDissolve,
  expandGroups,
  group,
  move,
  paste,
  razor,
  remove,
  reorder,
  retime,
  slip,
  snapDelta,
  snapPoints,
  sourceLength,
  split,
  trim,
} from '../../src/core/timeline'

const second = 30
function fixture(n = 3, len = second * 5) {
  const s = makeSequence('Timeline', 1280, 720, second)
  const t = s.tracks[2]
  const asset: Asset = {
    id: 'ab',
    duration: 10,
    kind: 'video',
    name: 'source',
    date: 0,
    hasAudio: true,
    mime: 'video/webm',
    width: 1280,
    height: 720,
    size: 500,
  }
  const clips = Array.from({ length: n }, (_, i) => makeClip('video', 'V' + i, i * len, len, asset.id))
  t.clips.push(...clips)
  return { s, t, asset, clips, a: clips[0], b: clips[1], c: clips[2] }
}
describe('frame boundaries and source ranges', () => {
  it('10 s split at 4 s produces half-open 4 s and 6 s ranges', () => {
    const { s, t, a, asset } = fixture(1, 300)
    const right = split(t, a.id, 120)!
    expect([a.start, end(a), a.duration, a.offset]).toEqual([0, 120, 120, 0])
    expect([right.start, end(right), right.duration, right.offset]).toEqual([120, 300, 180, 120])
    expect(right.assetId).toBe(asset.id)
    expect(right.id).not.toEqual(a.id)
    expect(lengthOf(s)).toBe(300)
    expect(asset.duration).toBe(10)
  })
  it('does not split at either endpoint, in a gap or on a locked track', () => {
    const { t, a } = fixture(1)
    for (const k of [0, 150, -1, 70.5, 160]) expect(split(t, a.id, k)).toBeUndefined()
    t.locked = true
    expect(split(t, a.id, 2)).toBeUndefined()
    expect(t.clips).toHaveLength(1)
  })
  it('retains the sampled curve and fractional source positions after split', () => {
    const { t, a } = fixture(1)
    a.speed = 0.25
    a.keys = [
      { id: 'ka', property: 'x', frame: 0, value: 0, ease: 'smooth' },
      { id: 'kb', property: 'x', frame: 139, value: 200, ease: 'linear' },
    ]
    const before = structuredClone(a)
    const right = split(t, a.id, 101)!
    expect(right.offset).toBe(25.25)
    expect(right.keys[0].id).not.toBe(before.keys[0].id)
    for (let f = 0; f < before.duration; f++) {
      expect(valueAt(f >= 101 ? right : a, 'x', f >= 101 ? f - 101 : f)).toBeCloseTo(valueAt(before, 'x', f))
    }
  })
  it('updates source in and effective duration on trim and has no side effects on failure', () => {
    const { a } = fixture(1, 300)
    expect(trim(a, 'left', 30, 300)).toBe(true)
    expect([a.start, a.offset, a.duration]).toEqual([30, 30, 270])
    const before = structuredClone(a)
    expect(trim(a, 'left', -31, 300)).toBe(false)
    expect(trim(a, 'right', 1, 300)).toBe(false)
    expect(trim(a, 'right', -270, 300)).toBe(false)
    expect(a).toEqual(before)
    expect(trim(a, 'right', -1, 300)).toBe(true)
    expect(trim(a, 'right', 1, 300)).toBe(true)
    expect(trim(a, 'left', -30, 300)).toBe(true)
    expect(a.duration).toBe(300)
    expect(a.offset).toBe(0)
  })
  it('keeps the still source at zero and allows extensions', () => {
    const { s } = fixture()
    const c = makeClip('image', 'A', 45, 150, 'png')
    expect(sourceLength(c, s, [])).toBe(Infinity)
    expect(trim(c, 'left', -10, Infinity)).toBe(true)
    expect(c.offset).toBe(0)
    expect(trim(c, 'right', 500, Infinity)).toBe(true)
    expect(slip(c, 3, Infinity)).toBe(false)
  })
  it('maps 10 seconds to 5 at 2×, to 40 at .25×, rejects invalid rates', () => {
    const { a } = fixture(1, 300)
    expect(retime(a, 2, 300)).toBe(true)
    expect(a.duration).toBe(150)
    expect(retime(a, 0.25, 300)).toBe(true)
    expect(a.duration).toBe(1200)
    expect(retime(a, 0, 300)).toBe(false)
    expect(retime(a, NaN, 300)).toBe(false)
    expect(retime(a, 2, 0)).toBe(false)
  })
  it('slips media without moving timeline boundaries', () => {
    const { a } = fixture()
    expect(slip(a, 25, 300)).toBe(true)
    expect([a.offset, a.start, a.duration]).toEqual([25, 0, 150])
    expect(slip(a, -26, 300)).toBe(false)
    expect(slip(a, 130, 300)).toBe(false)
  })
  it('formats full hours, minutes, seconds and frame number', () => {
    for (const fps of [24, 25, 30, 50, 60]) expect(tc(3723 * fps + 7, fps)).toBe('01:02:03:07')
    expect(tc(1799, 30)).toBe('00:00:59:29')
    expect(tc(1800, 30)).toBe('00:01:00:00')
  })
})
describe('timeline structure and alignment', () => {
  it('respects layer order, minimum duration, gaps and source length', () => {
    const { s, asset, a } = fixture(1)
    expect(s.tracks.map((t) => t.name)).toEqual(['T1', 'V2', 'V1', 'A1'])
    expect(sourceLength(a, s, [asset])).toBe(300)
    expect(sourceLength(a, s, [])).toBe(0)
    s.minimum = 180
    expect(lengthOf(s)).toBe(180)
    s.tracks[0].clips.push(makeClip('text', 'hello', 180, 50))
    expect(lengthOf(s)).toBe(230)
  })
  it('moves a clip to another visible layer, rejecting audio or locked targets and negative start', () => {
    const { s, t, a } = fixture()
    expect(move(s, [a.id], -1)).toBe(false)
    expect(move(s, [a.id], 0, s.tracks[3].id)).toBe(false)
    expect(move(s, [a.id], 22, s.tracks[1].id)).toBe(true)
    expect(t.clips).toHaveLength(2)
    expect(s.tracks[1].clips[0].start).toBe(22)
    t.locked = true
    expect(move(s, [a.id], 17, t.id)).toBe(false)
    expect(s.tracks[1].clips[0].start).toBe(22)
  })
  it('exchanges unequal neighbors while preserving the gap and total length', () => {
    const { s, t, a, b } = fixture(2)
    a.duration = 110
    expect(reorder(t, a.id, 1)).toBe(true)
    expect([b.start, a.start, lengthOf(s)]).toEqual([0, 190, 300])
    expect(reorder(t, a.id, -1)).toBe(true)
    expect([a.start, b.start, lengthOf(s)]).toEqual([0, 150, 300])
    expect(reorder(t, a.id, -1)).toBe(false)
    b.start = 100
    expect(reorder(t, a.id, 1)).toBe(false)
  })
  it('trims detached linked audio alongside video and refuses a locked partner', () => {
    const { s, a, asset } = fixture(1)
    const sound = makeClip('audio', 'Detached', 0, 150, asset.id)
    s.tracks[3].clips.push(sound)
    group(s, [a.id, sound.id], true)
    const op = { id: a.id, ids: [a.id, sound.id], mode: 'trim' as const, edge: 'left' as const, delta: 15 }
    expect(applyGesture(s, [asset], op)).toBe(true)
    expect([a.offset, sound.offset, a.duration, sound.duration]).toEqual([15, 15, 135, 135])
    s.tracks[3].locked = true
    expect(applyGesture(s, [asset], op)).toBe(false)
    expect([a.offset, sound.offset]).toEqual([15, 15])
  })
  it('snaps either edge to cursor, marker, key, other track, sequence end', () => {
    const { s, a } = fixture(1)
    s.markers.push({ id: 'm', frame: 70, color: '#fff', name: 'M', description: '', category: 'Cut' })
    const other = makeClip('audio', 'Music', 100, 150)
    other.keys.push({ id: 'k', frame: 25, ease: 'linear', property: 'pan', value: 0 })
    s.tracks[3].clips.push(other)
    const points = snapPoints(s, [a.id], 50)
    expect(points).toEqual([0, 50, 70, 100, 125, 250])
    expect(snapDelta([0, 150], 97, points, 5)).toBe(100)
    expect(snapDelta([0], 67, points, 4)).toBe(70)
    expect(snapDelta([0], 46, points, 4)).toBe(50)
    expect(snapDelta([0], 46, points, 3)).toBe(46)
    expect(snapDelta([0], 123, points, 4)).toBe(125)
  })
  it('cross dissolves 5 + 5 into 9 seconds, adjusts or restores the overlap', () => {
    const { s, t, b } = fixture(2)
    expect(crossDissolve(t, b, 30, 'linear')).toBe(true)
    expect(lengthOf(s)).toBe(270)
    expect(b.start).toBe(120)
    expect(crossDissolve(t, b, 15, 'smooth')).toBe(true)
    expect(lengthOf(s)).toBe(285)
    expect(crossDissolve(t, b, 0, 'smooth')).toBe(true)
    expect(lengthOf(s)).toBe(300)
    expect(b.transition).toBeUndefined()
  })
  it('rejects a dissolve without handles or over a gap', () => {
    const { s, t, a, b } = fixture(2)
    expect(crossDissolve(t, a, 20, 'linear')).toBe(false)
    expect(crossDissolve(t, b, 151, 'linear')).toBe(false)
    expect(lengthOf(s)).toBe(300)
    b.start += 3
    expect(crossDissolve(t, b, 30, 'linear')).toBe(false)
  })
  it('ripple removes the union, preserving unrelated gaps and other tracks', () => {
    const { s, b, c, t, clips } = fixture(4)
    const sound = makeClip('audio', 'A', 300, 250)
    s.tracks[3].clips.push(sound)
    c.start -= 30
    clips[3].start += 7
    expect(remove(s, [b.id, c.id], true)).toBe(2)
    expect(t.clips[1].start).toBe(187)
    expect(sound.start).toBe(300)
    closeGaps(t)
    expect(t.clips[1].start).toBe(150)
  })
  it('performs roll, slide and ripple on source-safe intervals', () => {
    const { s, a, b, c, asset } = fixture()
    b.offset = 40
    c.offset = 40
    const gesture = { id: b.id, ids: [b.id], edge: 'left' as const, delta: 10 }
    expect(applyGesture(s, [asset], { ...gesture, mode: 'roll' })).toBe(true)
    expect([end(a), b.start, end(b)]).toEqual([160, 160, 300])
    expect(applyGesture(s, [asset], { ...gesture, mode: 'slide' })).toBe(true)
    expect([end(a), b.start, end(b), c.start, end(c)]).toEqual([170, 170, 310, 310, 450])
    expect(applyGesture(s, [asset], { ...gesture, mode: 'ripple' })).toBe(true)
    expect([b.start, b.offset, end(b), c.start, end(c)]).toEqual([170, 60, 300, 300, 440])
  })
  it('roll is atomic if next clip has no available preroll', () => {
    const { s, b, asset } = fixture()
    const before = structuredClone(s)
    expect(applyGesture(s, [asset], { id: b.id, ids: [b.id], mode: 'roll', edge: 'left', delta: -20 })).toBe(
      false,
    )
    expect(s).toEqual(before)
  })
  it('keeps linked groups on split and creates independent copies on paste', () => {
    const { s, a } = fixture()
    const sound = makeClip('audio', 'A', 0, 150)
    s.tracks[3].clips.push(sound)
    group(s, [a.id, sound.id], true)
    const ids = expandGroups(s, [a.id])
    expect(ids).toContain(sound.id)
    const cuts = razor(s, ids, 30)
    expect(cuts).toHaveLength(2)
    expect(expandGroups(s, [cuts[0]])).toEqual(cuts)
    const copied = copyClips(s, cuts)
    const pasted = paste(s, copied, 500)
    const [first, second] = pasted.map((id) => clipOf(s, id) as Clip)
    expect(first.group).toBe(second.group)
    expect(first.group).not.toBe(copied[0].clip.group)
    expect(first.id).not.toBe(copied[0].clip.id)
    expect(first.start).toBe(500)
    first.audio.volume = 0
    expect(copied[0].clip.audio.volume).toBe(1)
    group(s, pasted, false)
    expect(expandGroups(s, [first.id])).toEqual([first.id])
  })
})
