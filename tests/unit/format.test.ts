import { it, expect } from 'vitest'
import { makeClip, makeProject, uid } from '../../src/core/model'
import { pack, unpack, validate } from '../../src/core/format'
it('complete archive checks hashes, restores blobs and creates an independent project', async () => {
  const p = makeProject('música'),
    id = uid(),
    b = new Blob(['wave-data'])
  p.assets.push({
    id,
    name: 'wave',
    kind: 'audio',
    duration: 1,
    hasAudio: true,
    size: b.size,
    mime: 'audio/wav',
    date: 0,
    width: 0,
    height: 0,
  })
  p.sequences[0].tracks[3].clips.push(makeClip('audio', 'sample', 0, 30, id))
  const full = await pack(p, new Map([[id, b]])),
    copy = await unpack(full)
  expect(copy.p.id).not.toEqual(p.id)
  expect(copy.p.sequences).toEqual(p.sequences)
  expect(await copy.files.get(id)?.text()).toBe('wave-data')
  await expect(unpack(new Blob([full.slice(0, -1), 'x']))).rejects.toThrow('SHA')
  expect((await unpack(await pack(p, new Map(), false))).files.size).toBe(0)
  await expect(pack(p, new Map())).rejects.toThrow('Relink')
})
it('rejects bad versions, ids, dimensions and dangling references', () => {
  const p = makeProject('1')
  expect(() => validate({ ...p, version: 2 })).toThrow()
  expect(() => validate({ ...p, active: 'x' })).toThrow()
  p.sequences[0].tracks[0].clips.push(makeClip('video', 'v', 1, 4, 'missing'))
  expect(() => validate(p)).toThrow()
  p.sequences[0].width = 65535
  expect(() => validate(p)).toThrow()
})
