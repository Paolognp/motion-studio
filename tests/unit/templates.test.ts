import { describe, expect, it } from 'vitest'
import { translator } from '../../src/app/preferences'
import { validate } from '../../src/core/format'
import { lengthOf, sequence, type Asset } from '../../src/core/model'
import { arrange, templates, demoTemplate, scoreWav } from '../../src/core/templates'
import { lessons } from '../../src/ui/lessons'

describe('original sample projects', () => {
  for (const lang of ['en', 'es'] as const) {
    const t = translator(lang)
    it('constructs 17 editable templates plus a demo in ' + lang, () => {
      const catalog = templates(t)
      expect(catalog).toHaveLength(17)
      const ids = new Set<string>()
      for (const item of [...catalog, demoTemplate(t)]) {
        const kinds: Asset['kind'][] =
          item.layout === 'slideshow' ? ['image', 'image', 'image', 'audio'] : ['image', 'image', 'audio']
        const assets: Asset[] = kinds.map((kind, i) => ({
          id: 'asset-' + i,
          kind,
          name: kind + i,
          size: 32768,
          date: 0,
          width: item.width,
          height: item.height,
          mime: kind === 'image' ? 'image/jpeg' : 'audio/wav',
          hasAudio: kind === 'audio',
          duration: item.seconds,
        }))
        const p = validate(arrange(item, assets, t))
        ids.add(p.id)
        const s = sequence(p)
        expect(lengthOf(s)).toBe(item.fps * item.seconds)
        expect(s.markers.length).toBeGreaterThanOrEqual(2)
        const clips = s.tracks.flatMap((track) => track.clips)
        expect(clips.some((c) => c.kind === 'audio')).toBe(true)
        expect(clips.some((c) => c.kind === 'text' && c.keys.length >= 2)).toBe(true)
        expect(clips.some((c) => c.kind === 'image')).toBe(true)
        expect(clips.some((c) => c.kind === 'graphic')).toBe(true)
        expect(clips.some((c) => c.out || c.transition)).toBe(true)
        for (const clip of clips) for (const key of clip.keys) expect(key.frame).toBeLessThan(clip.duration)
      }
      expect(ids.size).toBe(18)
    })
    it('defines 18 exercises in ' + lang, () => {
      const syllabus = lessons(t)
      expect(new Set(syllabus.map((l) => l.title)).size).toBe(18)
      for (const lesson of syllabus) {
        expect(lesson.steps.length).toBeGreaterThan(1)
        for (const section of [lesson.goal, lesson.explanation, lesson.practice, ...lesson.steps]) {
          expect(section.length).toBeGreaterThan(8)
        }
      }
    })
  }

  it('writes deterministic audible mono PCM16 at 48 kHz', () => {
    const wav = scoreWav(2, 1)
    expect(wav.byteLength).toBe(44 + 2 * 48000 * 2)
    const dv = new DataView(wav)
    expect(dv.getUint16(22, true)).toBe(1)
    expect(dv.getUint32(24, true)).toBe(48000)
    expect(dv.getUint16(34, true)).toBe(16)
    expect(dv.getUint32(40, true)).toBe(wav.byteLength - 44)
    const samples = new Int16Array(wav, 44)
    let peak = 0
    for (const v of samples) peak = Math.max(Math.abs(v), peak)
    expect(peak).toBeGreaterThan(4000)
    expect(peak).toBeLessThan(32767)
    expect(new Uint8Array(wav).every((v, i) => v === reference[i])).toBe(true)
  })
})
const reference = new Uint8Array(scoreWav(2, 1))
