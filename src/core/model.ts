// All time values are integer sequence frames, source offsets allow fractions.
// Asset metadata duration is in seconds. Track zero is on top.
export type Kind = 'video' | 'image' | 'audio' | 'text' | 'caption' | 'graphic'
export type Ease = 'linear' | 'hold' | 'in' | 'out' | 'smooth'
export interface Keyframe {
  id: string
  frame: number
  property: string
  value: number
  ease: Ease
}
export interface Effect {
  id: string
  type: string
  enabled: boolean
  value: number
  color?: string
  softness?: number
}
export interface Transition {
  type: string
  frames: number
  ease: Ease
}
export interface AudioSettings {
  limit?: boolean
  volume: number
  pan: number
  mute: boolean
  fadeIn: number
  fadeOut: number
  lowpass: number
  highpass: number
  bass: number
  treble: number
  compress: boolean
}
export interface Transform {
  x: number
  y: number
  scale: number
  scaleY: number
  rotation: number
  opacity: number
  flipX: boolean
  flipY: boolean
  cropL: number
  cropR: number
  cropT: number
  cropB: number
}
// x,y in pixels relative to center, scale 1 = contain, scaleY is extra multiplier, opacity + crops 0..1
export interface Clip extends Transform {
  id: string
  kind: Kind
  name: string
  assetId?: string
  start: number
  duration: number
  offset: number
  speed: number
  group?: string
  audio: AudioSettings
  keys: Keyframe[]
  effects: Effect[]
  transition?: Transition
  out?: Transition
  text: string
  font: string
  fontSize: number
  color: string
  bg: string
  bold: boolean
  italic: boolean
  align: 'left' | 'center' | 'right'
  stroke: number
  shadow: number
  spacing: number
  lineHeight: number
  shape: string
  blend: GlobalCompositeOperation
  mask: string
  feather: number
  invert: boolean
}
export interface Track {
  id: string
  kind: Kind
  name: string
  clips: Clip[]
  locked: boolean
  hidden: boolean
  solo: boolean
  height: number
  audio: AudioSettings
}
export interface Marker {
  id: string
  frame: number
  name: string
  color: string
  description: string
  category: string
}
export interface Sequence {
  id: string
  name: string
  width: number
  height: number
  fps: number
  sampleRate: number
  background: string
  minimum: number
  tracks: Track[]
  markers: Marker[]
  master: AudioSettings
}
export interface Asset {
  id: string
  name: string
  kind: 'video' | 'audio' | 'image'
  size: number
  mime: string
  duration: number
  width: number
  height: number
  fps?: number
  codec?: string
  sampleRate?: number
  channels?: number
  thumb?: string
  wave?: number[]
  hasAudio: boolean
  date: number
  bin?: string
  tags?: string
  favorite?: boolean
  proxy?: { width: number; height: number; size: number }
}
export interface Project {
  version: 1
  id: string
  name: string
  description: string
  created: number
  updated: number
  favorite: boolean
  archived: boolean
  assets: Asset[]
  sequences: Sequence[]
  active: string
  thumb?: string
}
export type Files = Map<string, Blob> // keyed by asset id. proxy = id + ':proxy'
export type Lang = 'es' | 'en'
export const uid = () => crypto.randomUUID()
export const end = (c: Clip) => c.start + c.duration
export const lengthOf = (s: Sequence) =>
  s.tracks.reduce((n, t) => t.clips.reduce((m, c) => Math.max(m, end(c)), n), s.minimum)
export const sequence = (p: Project) => p.sequences.find((s) => s.id === p.active) ?? p.sequences[0]
export const trackOf = (s: Sequence, id: string) => s.tracks.find((t) => t.clips.some((c) => c.id === id))
export const clipOf = (s: Sequence, id: string) => trackOf(s, id)?.clips.find((c) => c.id === id)
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
export const tc = (f: number, fps: number) =>
  [Math.floor(f / fps / 3600), Math.floor(f / fps / 60) % 60, Math.floor(f / fps) % 60, Math.floor(f % fps)]
    .map((n) => String(n).padStart(2, '0'))
    .join(':')
export const sound = (): AudioSettings => ({
  volume: 1,
  pan: 0,
  mute: false,
  fadeIn: 0,
  fadeOut: 0,
  lowpass: 20000,
  highpass: 0,
  bass: 0,
  treble: 0,
  compress: false,
})
export const makeTrack = (kind: Kind, name: string): Track => ({
  id: uid(),
  kind,
  name,
  clips: [],
  locked: false,
  hidden: false,
  solo: false,
  height: kind === 'audio' ? 64 : 56,
  audio: sound(),
})
export const makeClip = (
  kind: Kind,
  name: string,
  start: number,
  duration: number,
  assetId?: string,
): Clip => ({
  id: uid(),
  kind,
  name,
  start,
  duration,
  assetId,
  offset: 0,
  speed: 1,
  x: 0,
  y: 0,
  scale: 1,
  scaleY: 1,
  rotation: 0,
  opacity: 1,
  flipX: false,
  flipY: false,
  cropL: 0,
  cropR: 0,
  cropT: 0,
  cropB: 0,
  audio: sound(),
  keys: [],
  effects: [],
  text: name,
  font: 'Inter Variable',
  fontSize: 74,
  color: '#ffffff',
  bg: 'transparent',
  bold: true,
  italic: false,
  align: 'center',
  stroke: 0,
  shadow: 0,
  spacing: 0,
  lineHeight: 1.15,
  shape: 'rect',
  blend: 'source-over',
  mask: 'none',
  feather: 0,
  invert: false,
})
export function makeSequence(name: string, width = 1920, height = 1080, fps = 30): Sequence {
  return {
    id: uid(),
    name,
    width,
    height,
    fps,
    sampleRate: 48000,
    minimum: 0,
    background: '#10121b',
    tracks: [
      makeTrack('text', 'T1'),
      makeTrack('video', 'V2'),
      makeTrack('video', 'V1'),
      makeTrack('audio', 'A1'),
    ],
    markers: [],
    master: sound(),
  }
}
export function makeProject(name: string, s = makeSequence('01')): Project {
  return {
    version: 1,
    id: uid(),
    name,
    description: '',
    created: Date.now(),
    updated: Date.now(),
    favorite: false,
    archived: false,
    assets: [],
    sequences: [s],
    active: s.id,
  }
}
