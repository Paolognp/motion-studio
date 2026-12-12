import { describe, it, expect } from 'vitest'
import { makeSequence, makeClip, sound } from '../../src/core/model'
import { activeAudio, analyzeClip, crossEnvelopes, fadeAt, mix, toDb } from '../../src/core/audio'
import { peakWave } from '../../src/core/import'

function pcm(...channels: Float32Array[]) {
  return {
    numberOfChannels: channels.length,
    sampleRate: 1000,
    length: channels[0].length,
    duration: channels[0].length / 1000,
    getChannelData: (c: number) => channels[c],
  } as AudioBuffer
}

describe('non-destructive audio selection and signal analysis', () => {
  it('keeps overlapping audio and filters mute/solo and exclusive out points', () => {
    const s = makeSequence('mix')
    const [a, b] = s.tracks
    a.clips = [makeClip('audio', 'music', 0, 100), makeClip('text', 'title', 0, 100)]
    b.clips = [makeClip('video', 'voice', 50, 30)]
    expect(activeAudio(s, 0, 50)).toEqual([{ track: a, clips: [a.clips[0]] }])
    expect(activeAudio(s, 50, 80)).toHaveLength(2)
    b.solo = true
    expect(activeAudio(s, 50, 80)[0].track.id).toBe(b.id)
    b.audio.mute = true
    expect(activeAudio(s, 50, 80)).toEqual([])
    b.solo = false
    a.clips[0].audio.mute = true
    expect(activeAudio(s, 0, 100)).toEqual([])
    a.clips[0].audio.mute = false
    s.master.mute = true
    expect(activeAudio(s, 0, 100)).toEqual([])
  })
  it('handles zero-length and overlapping fades and real dBFS', () => {
    const a = sound()
    expect(fadeAt(a, 0, 120)).toBe(1)
    a.fadeIn = a.fadeOut = 90
    expect(fadeAt(a, 60, 120)).toBeCloseTo(2 / 3)
    expect(fadeAt(a, 90, 120)).toBeCloseTo(1 / 3)
    expect(fadeAt(a, 120, 120)).toBe(0)
    expect(toDb(0)).toBe(-Infinity)
    expect(toDb(0.5)).toBeCloseTo(-6.0206, 4)
  })
  it('only links a real adjacent cross dissolve', () => {
    const t = makeSequence('cross').tracks[0]
    const left = makeClip('video', 'l', 0, 90)
    const right = makeClip('video', 'r', 60, 90)
    right.transition = { type: 'cross', frames: 30, ease: 'smooth' }
    t.clips = [right, left]
    expect(crossEnvelopes(t).get(left.id)).toEqual(right.transition)
    left.duration--
    expect(crossEnvelopes(t).size).toBe(0)
  })
  it('measures all channels, ignoring trimmed samples, and maps silence through speed', () => {
    const a = new Float32Array(4000),
      b = new Float32Array(4000)
    a[0] = 1
    b.fill(-0.75, 1000, 1500)
    a.fill(0.5, 2500, 3000)
    const source = pcm(a, b)
    const clip = makeClip('audio', 'a', 30, 30)
    clip.offset = 30
    clip.speed = 2
    const result = analyzeClip(source, clip, 30)
    expect(result.peak).toBe(0.75)
    expect(result.quiet).toHaveLength(1)
    expect(result.quiet[0].start).toBeCloseTo(38, 0)
    expect(result.quiet[0].end).toBe(53)
    const peaks = peakWave(source)
    expect(peaks).toHaveLength(320)
    expect(peaks[0]).toBe(1)
    expect(peaks[90]).toBe(0.75)
    expect(peaks[170]).toBe(0)
  })
  it('aborts early and rejects invalid ranges, excessive memory and missing blobs', async () => {
    const s = makeSequence('missing')
    s.tracks[0].clips.push(makeClip('audio', 'MissingPCM', 0, 30, 'x'))
    const files = new Map()
    await expect(mix(s, files, 0, 30)).rejects.toThrow('MissingPCM')
    await expect(mix(s, files, 0, 0)).rejects.toThrow('192 MiB')
    await expect(mix(s, files, 0, 300000)).rejects.toThrow('192 MiB')
    await expect(mix(s, files, 0, 30, AbortSignal.abort())).rejects.toMatchObject({ name: 'AbortError' })
  })
})
