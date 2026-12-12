import { effects } from './effects'
import { z } from 'zod'
import { uid, type Files, type Project, type Asset } from './model'

z.config({ jitless: true })
const id = z.string().regex(/^[\w.-]{1,128}$/),
  str = z.string().max(2048),
  n = z.number().finite(),
  flag = z.boolean(),
  f = n.int().min(0).max(1e8)
const dim = n.int().min(16).max(4096)
const kind = z.enum(['audio', 'video', 'image', 'text', 'caption', 'graphic'])
const thumb = z
  .string()
  .max(1_000_000)
  .regex(/^data:image\/(webp|png|jpeg);base64,/)
  .optional()
const ease = z.enum(['in', 'out', 'linear', 'smooth', 'hold'])
const transition = z.object({
  frames: f,
  type: z.enum([
    'cross',
    'fade',
    'dipBlack',
    'dipWhite',
    'left',
    'right',
    'up',
    'down',
    'wipe',
    'zoom',
    'blur',
  ]),
  ease,
})
const audio = z.object({
  volume: n.min(0).max(32),
  pan: n.min(-1).max(1),
  mute: flag,
  fadeIn: n.nonnegative(),
  fadeOut: n.nonnegative(),
  lowpass: n,
  highpass: n,
  bass: n,
  treble: n,
  compress: flag,
  limit: flag.optional(),
})
const asset = z.object({
  id,
  name: str,
  kind: z.enum(['video', 'image', 'audio']),
  size: n.int().nonnegative(),
  mime: z.string().max(128),
  duration: n.positive(),
  width: f,
  height: f,
  fps: n.optional(),
  codec: str.optional(),
  sampleRate: n.optional(),
  channels: n.optional(),
  thumb,
  wave: z.array(n).max(131072).optional(),
  hasAudio: flag,
  date: n,
  bin: str.optional(),
  tags: str.optional(),
  favorite: flag.optional(),
})
const blend = z.enum([
  'source-over',
  'multiply',
  'screen',
  'overlay',
  'lighter',
  'darken',
  'lighten',
  'difference',
  'hard-light',
  'soft-light',
  'exclusion',
  'color-dodge',
  'color-burn',
  'hue',
  'saturation',
  'color',
  'luminosity',
])
const clip = z.object({
  id,
  name: str,
  kind,
  assetId: id.optional(),
  group: id.optional(),
  start: f,
  duration: f.min(1),
  offset: n.nonnegative(),
  speed: n.positive().max(1000),
  x: n,
  y: n,
  scale: n,
  scaleY: n,
  opacity: n,
  rotation: n,
  cropL: n,
  cropR: n,
  cropT: n,
  cropB: n,
  flipX: flag,
  flipY: flag,
  audio,
  keys: z.array(z.object({ id, frame: n.int(), property: str, value: n, ease })).max(20000),
  effects: z
    .array(
      z.object({
        id,
        type: str.refine((v) => Object.hasOwn(effects, v)),
        enabled: flag,
        value: n,
        color: str.optional(),
        softness: n.optional(),
      }),
    )
    .max(256),
  transition: transition.optional(),
  out: transition.optional(),
  text: z.string().max(100000),
  font: str,
  fontSize: n.max(10000),
  color: str,
  bg: str,
  bold: flag,
  italic: flag,
  align: z.enum(['left', 'center', 'right']),
  stroke: n,
  shadow: n,
  spacing: n,
  lineHeight: n,
  shape: str,
  mask: str,
  blend,
  feather: n,
  invert: flag,
})
const seq = z.object({
  id,
  name: str,
  width: dim,
  height: dim,
  fps: n.int().min(1).max(120),
  sampleRate: n.int().min(8000).max(96000),
  background: str,
  minimum: f,
  master: audio,
  markers: z.array(
    z.object({
      id,
      frame: f,
      name: str,
      color: z.string().regex(/^#[0-9a-f]{6}$/i),
      description: str,
      category: str,
    }),
  ),
  tracks: z
    .array(
      z.object({
        id,
        kind,
        name: str,
        locked: flag,
        hidden: flag,
        solo: flag,
        audio,
        height: n,
        clips: z.array(clip).max(10000),
      }),
    )
    .max(500),
})
const schema = z.object({
  version: z.literal(1),
  id,
  name: str,
  description: z.string().max(20000),
  created: n,
  updated: n,
  favorite: flag,
  archived: flag,
  assets: z.array(asset).max(5000),
  sequences: z.array(seq).min(1).max(128),
  active: id,
  thumb,
})
const invalid = () => new Error('Proyecto inválido o incompleto · Invalid or incomplete project')
export function validate(raw: unknown): Project {
  const p = schema.parse(raw)
  const unique = (items: { id: string }[]) => new Set(items.map((i) => i.id)).size === items.length
  if (!unique(p.sequences) || !unique(p.assets) || !p.sequences.some((s) => s.id === p.active))
    throw invalid()
  const sources = new Map(p.assets.map((a) => [a.id, a]))
  for (const s of p.sequences) {
    const clips = s.tracks.flatMap((t) => t.clips)
    if (!unique(s.tracks) || !unique(clips) || s.width * s.height > 8294400) throw invalid()
    for (const c of clips) {
      if (!['video', 'audio', 'image'].includes(c.kind)) continue
      const a = sources.get(c.assetId ?? '')
      if (!a || !(a.kind === c.kind || (c.kind === 'audio' && a.hasAudio))) throw invalid()
      if (c.kind !== 'image' && c.offset + (c.duration - 1) * c.speed >= a.duration * s.fps + 0.001)
        throw invalid()
    }
  }
  return p
}
const magic = 'MOTION1\n',
  maxJson = 64 * 1024 * 1024
const entry = z.object({
  id,
  size: f.or(
    n
      .int()
      .min(0)
      .max(2 ** 31),
  ),
  hashes: z.array(z.string().length(64)).max(256),
})
const manifest = z.object({
  format: z.literal('motionstudio'),
  version: z.literal(1),
  complete: flag,
  project: z.unknown(),
  entries: z.array(entry).max(5000),
})
const block = 8 * 1024 * 1024
async function hashes(file: Blob) {
  const list: string[] = []
  for (let i = 0; i < file.size; i += block) {
    const digest = await crypto.subtle.digest('SHA-256', await file.slice(i, i + block).arrayBuffer())
    list.push(Array.from(new Uint8Array(digest), (x) => x.toString(16).padStart(2, '0')).join(''))
  }
  return list
}
export async function pack(input: Project, files: Files, complete = true) {
  const project = validate(input)
  const entries = [],
    payload: Blob[] = []
  if (complete)
    for (const a of project.assets) {
      const b = files.get(a.id)
      if (!b || b.size !== a.size) throw Error('Relink · Volver a vincular: ' + a.name)
      entries.push({ id: a.id, size: b.size, hashes: await hashes(b) })
      payload.push(b)
    }
  const json = new TextEncoder().encode(
    JSON.stringify({ format: 'motionstudio', version: 1, complete, project, entries }),
  )
  if (json.length > maxJson) throw invalid()
  const length = new DataView(new ArrayBuffer(4))
  length.setUint32(0, json.byteLength, true)
  return new Blob([magic, length, json, ...payload], { type: 'application/octet-stream' })
}
function mime(a: Asset) {
  return /^(video|audio)\/[a-z0-9.+-]+$|^image\/(png|jpeg|webp|gif|avif)$/i.test(a.mime)
    ? a.mime
    : 'application/octet-stream'
}
export async function unpack(file: Blob) {
  if ((await file.slice(0, 8).text()) !== magic) throw invalid()
  const length = new DataView(await file.slice(8, 12).arrayBuffer()).getUint32(0, true)
  if (length > maxJson || length + 12 > file.size) throw invalid()
  let pos = 12 + length
  const { project, entries, complete } = manifest.parse(JSON.parse(await file.slice(12, pos).text()))
  const p = validate(project)
  const files: Files = new Map()
  if (entries.length !== (complete ? p.assets.length : 0)) throw invalid()
  for (const [i, e] of entries.entries()) {
    const a = p.assets[i]
    if (e.id !== a.id || e.size !== a.size || pos + e.size > file.size) throw invalid()
    const b = file.slice(pos, pos + e.size, mime(a))
    if (a.kind === 'image') {
      const h = String.fromCharCode(...new Uint8Array(await b.slice(0, 12).arrayBuffer()))
      if (
        !h.startsWith('\x89PNG') &&
        !h.startsWith('\xff\xd8\xff') &&
        !h.startsWith('GIF8') &&
        !(h.startsWith('RIFF') && h.slice(8) === 'WEBP')
      )
        throw invalid()
    }
    if ((await hashes(b)).join() !== e.hashes.join()) throw Error('SHA-256 · ' + a.name)
    files.set(e.id, b)
    pos += e.size
  }
  if (pos !== file.size) throw invalid()
  p.id = uid()
  p.updated = Date.now()
  p.archived = false
  return { p, files, complete }
}
export function download(file: Blob, name: string) {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = name.replace(/[\\/:*?"<>|]/g, '-')
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}
