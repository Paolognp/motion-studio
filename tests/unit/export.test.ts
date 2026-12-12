import { describe, it, expect } from 'vitest'
import { defaultSettings, frameCount, sampleFrame, pcmWav, preflight, render } from '../../src/core/export'
import { makeClip, makeProject, makeSequence } from '../../src/core/model'
const scene = () => {
  const s = makeSequence('Export', 1280, 720, 30)
  const c = makeClip('text', 'Hello', 0, 300)
  s.tracks[0].clips.push(c)
  return { s, c, p: makeProject('Example', s), o: defaultSettings(s) }
}
describe('Deterministic export', () => {
  it('resamples from a half-open range without cumulative timestamp drift', () => {
    const { s, o } = scene()
    const range = { ...o, from: 31, to: 241, fps: 25 }
    expect(frameCount(s, range)).toBe(175)
    expect(sampleFrame(s, range, 0)).toBe(31)
    expect(sampleFrame(s, range, 174)).toBeCloseTo(239.8)
    expect(sampleFrame(s, range, 175)).toBe(241)
  })
  it('includes only samples beginning before a non-integral last frame', () => {
    const { s, o } = scene()
    const range = { ...o, to: 31, fps: 24 }
    expect(frameCount(s, range)).toBe(25)
    expect(sampleFrame(s, range, 24)).toBe(30)
  })
  it('does not silently invent audio or video while exporting WAV', () => {
    const { s, p, o } = scene()
    expect(preflight(p, s, new Map(), o)).toEqual({ audio: false, video: true, seconds: 10 })
    const wav = { ...o, format: 'wav' as const }
    expect(() => preflight(p, s, new Map(), wav)).toThrow(/No audio/)
    s.tracks[3].clips.push(makeClip('audio', 'Music', 0, 300, 'wav'))
    expect(preflight(p, s, new Map([['wav', new Blob(['sample'])]]), wav)).toEqual({
      audio: true,
      video: false,
      seconds: 10,
    })
    expect(frameCount(s, wav)).toBe(0)
  })
  it('detects a missing original, even with a proxy', () => {
    const { s, p, o } = scene()
    s.tracks[1].clips.push(makeClip('video', 'Test', 0, 300, 'media'))
    expect(() => preflight(p, s, new Map([['media:proxy', new Blob(['proxy'])]]), o)).toThrow(/Relink Test/)
  })
  it('rejects empty sequences, invalid dimensions, ranges and oversized work', () => {
    const { s, p, o, c } = scene()
    for (const patch of [
      { width: 31 },
      { height: 0 },
      { from: 1, to: 1 },
      { from: 60, to: 10 },
      { fps: 0 },
      { width: 4000, height: 4000 },
      { format: 'gif' as const, width: 1920 },
    ]) {
      expect(() => preflight(p, s, new Map(), { ...o, ...patch })).toThrow()
    }
    c.duration = 30 * 600
    expect(() => preflight(p, s, new Map(), { ...o, to: c.duration, videoKbps: 40000 })).toThrow(/memory/)
    s.tracks[0].clips = []
    expect(() => preflight(p, s, new Map(), o)).toThrow(/range/)
  })
  it('stops a cancelled export before touching any encoders', async () => {
    const { s, p, o } = scene()
    const cancel = new AbortController()
    cancel.abort()
    await expect(render(p, s, new Map(), o, cancel.signal)).rejects.toMatchObject({ name: 'AbortError' })
  })
  it('writes correctly interleaved little-endian PCM16, clipping signed extrema', async () => {
    const b = {
      length: 3,
      numberOfChannels: 2,
      sampleRate: 48000,
      getChannelData: (ch: number) => new Float32Array(ch ? [1, -0.5, 0] : [-1, 0, 1.2]),
    }
    const bytes = await pcmWav(b as AudioBuffer).arrayBuffer()
    const view = new DataView(bytes)
    expect(bytes.byteLength).toBe(56)
    expect(view.getUint32(24, true)).toBe(48000)
    expect(view.getUint32(40, true)).toBe(12)
    expect(Array.from({ length: 6 }, (_, i) => view.getInt16(44 + 2 * i, true))).toEqual([
      -32768, 32767, 0, -16384, 32767, 0,
    ])
  })
})
