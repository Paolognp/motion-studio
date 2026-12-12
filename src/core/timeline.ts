// All edit operations accept a draft. Invalid mutations are rejected before commit.
import {
  clipOf,
  end,
  lengthOf,
  trackOf,
  uid,
  type Asset,
  type Clip,
  type Ease,
  type Kind,
  type Sequence,
  type Track,
  type Transition,
} from './model'

export const compatible = (kind: Kind, track: Track) => (kind === 'audio') === (track.kind === 'audio')
const validFrame = (v: number) => Number.isSafeInteger(v) && v >= 0
const byStart = (a: Clip, b: Clip) => a.start - b.start
const timeEpsilon = 1e-7
export function sourceLength(c: Clip, s: Sequence, assets: Asset[]) {
  if (c.kind !== 'audio' && c.kind !== 'video') return Infinity
  return (assets.find((a) => a.id === c.assetId)?.duration ?? 0) * s.fps
}
function limitFades(c: Clip) {
  if (c.transition) c.transition.frames = Math.min(c.transition.frames, c.duration)
  if (c.out) c.out.frames = Math.min(c.out.frames, c.duration)
  c.audio.fadeIn = Math.min(c.duration, c.audio.fadeIn)
  c.audio.fadeOut = Math.min(c.duration, c.audio.fadeOut)
}
// Half-open [in,out). Keep off-screen keys so trims and splits preserve interpolation.
export function trim(c: Clip, edge: 'left' | 'right', delta: number, sourceFrames: number): boolean {
  if (!Number.isSafeInteger(delta) || !delta) return false
  const duration = c.duration + (edge === 'left' ? -delta : delta)
  const start = c.start + (edge === 'left' ? delta : 0)
  const offset = edge === 'left' && Number.isFinite(sourceFrames) ? c.offset + delta * c.speed : c.offset
  if (!validFrame(start) || !validFrame(duration) || !duration || offset < -timeEpsilon) return false
  if (edge === 'right' && delta > 0 && offset + (duration - 1) * c.speed >= sourceFrames - timeEpsilon)
    return false
  c.duration = duration
  c.start = start
  c.offset = Math.max(0, offset)
  if (edge === 'left') for (const key of c.keys) key.frame -= delta
  limitFades(c)
  return true
}
export function slip(c: Clip, delta: number, sourceFrames: number) {
  const offset = c.offset + delta
  if (
    !Number.isFinite(sourceFrames) ||
    !Number.isFinite(delta) ||
    !delta ||
    offset < -timeEpsilon ||
    offset + (c.duration - 1) * c.speed >= sourceFrames - timeEpsilon
  )
    return false
  c.offset = Math.max(0, offset)
  return true
}
export function retime(c: Clip, speed: number, sourceFrames: number): boolean {
  if (!Number.isFinite(speed) || speed <= 0 || speed === c.speed || !Number.isFinite(sourceFrames))
    return false
  const span = Math.min(c.duration * c.speed, sourceFrames - c.offset)
  if (span <= 0) return false
  const duration = Math.max(1, Math.round(span / speed))
  if (!validFrame(duration)) return false
  const ratio = c.speed / speed
  c.duration = duration
  c.speed = speed
  // Two keys may quantize to one frame. Keep the latter in source-time order.
  const seen = new Map<string, (typeof c.keys)[number]>()
  for (const key of [...c.keys].sort((a, b) => a.frame - b.frame)) {
    key.frame = Math.round(key.frame * ratio)
    seen.set(key.property + '/' + key.frame, key)
  }
  c.keys = [...seen.values()]
  limitFades(c)
  return true
}
// Preserve effect identifiers within a clip because automation addresses fx:<id>.
function cloneClip(c: Clip) {
  const copy = structuredClone(c)
  copy.id = uid()
  for (const key of copy.keys) key.id = uid()
  return copy
}
export function split(t: Track, id: string, frame: number): Clip | undefined {
  const i = t.clips.findIndex((c) => c.id === id)
  const c = t.clips[i]
  if (t.locked || !c || !validFrame(frame) || frame <= c.start || frame >= end(c)) return
  const right = cloneClip(c)
  const local = frame - c.start
  c.duration = local
  right.start = frame
  right.duration -= local
  if (c.kind === 'video' || c.kind === 'audio') right.offset += local * c.speed
  for (const key of right.keys) key.frame -= local
  delete right.transition
  delete c.out
  right.audio.fadeIn = 0
  c.audio.fadeOut = 0
  delete right.group
  limitFades(c)
  limitFades(right)
  t.clips.splice(i + 1, 0, right)
  return right
}
export function razor(s: Sequence, ids: string[], frame: number) {
  const groups = new Map<string, string>()
  const result: string[] = []
  for (const t of s.tracks) {
    for (const c of [...t.clips]) {
      if (ids.length && !ids.includes(c.id)) continue
      const part = split(t, c.id, frame)
      if (!part) continue
      if (c.group) {
        if (!groups.has(c.group)) groups.set(c.group, uid())
        part.group = groups.get(c.group)
      }
      result.push(part.id)
    }
  }
  return result
}
export function overlap(t: Track, prev: Clip, next: Clip, transition: Transition): boolean {
  if (t.locked || transition.type !== 'cross' || !validFrame(transition.frames) || prev.start >= next.start)
    return false
  const n = transition.frames
  if (n > Math.min(prev.duration, next.duration)) return false
  const old = end(prev) - next.start
  if (old < 0 || (old > 0 && next.transition?.type !== 'cross')) return false
  if (n === 0 && next.transition?.type !== 'cross') return false
  if (
    n > 0 &&
    (n === prev.duration ||
      (prev.transition?.frames ?? 0) + n > prev.duration ||
      n + (next.out?.frames ?? 0) > next.duration)
  )
    return false
  const after = t.clips.filter((c) => c.start > next.start)
  if (after.some((c) => c.start < next.start + n)) return false
  const delta = old - n
  for (const c of after) c.start += delta
  next.start += delta
  if (n) next.transition = { ...transition }
  else delete next.transition
  return true
}
export function crossDissolve(t: Track, next: Clip, frames: number, ease: Ease) {
  const order = [...t.clips].sort(byStart)
  const prev = order[order.findIndex((c) => c.id === next.id) - 1]
  return !!prev && overlap(t, prev, next, { frames, ease, type: 'cross' })
}
export function expandGroups(s: Sequence, ids: string[]) {
  const groups = new Set(ids.map((id) => clipOf(s, id)?.group).filter(Boolean))
  const expanded = new Set(ids)
  for (const t of s.tracks) for (const c of t.clips) if (c.group && groups.has(c.group)) expanded.add(c.id)
  return [...expanded]
}
export function group(s: Sequence, ids: string[], link: boolean) {
  const list = expandGroups(s, ids)
  if (list.some((i) => trackOf(s, i)?.locked) || (link && list.length < 2)) return false
  const id = uid()
  for (const i of list) {
    const c = clipOf(s, i)
    if (!c) continue
    if (link) c.group = id
    else delete c.group
  }
  return true
}
export function snapPoints(s: Sequence, selected: string[], frame: number) {
  const result = new Set([0, lengthOf(s), frame, ...s.markers.map((m) => m.frame)])
  for (const t of s.tracks)
    for (const c of t.clips)
      if (!selected.includes(c.id)) {
        result.add(c.start)
        result.add(end(c))
        for (const k of c.keys) if (k.frame >= 0 && k.frame < c.duration) result.add(c.start + k.frame)
      }
  return [...result].sort((a, b) => a - b)
}
// points is sorted. A binary search keeps dragging responsive with long timelines.
export function snapDelta(edges: number[], delta: number, points: number[], radius: number) {
  let best = Infinity,
    shift = 0
  for (const edge of edges) {
    const target = edge + delta
    let l = 0,
      r = points.length
    while (l < r) {
      const mid = (l + r) >>> 1
      if (points[mid] < target) l = mid + 1
      else r = mid
    }
    for (const point of [points[l - 1], points[l]]) {
      const d = point - target
      if (Math.abs(d) <= radius && Math.abs(d) < best) {
        best = Math.abs(d)
        shift = d
      }
    }
  }
  return delta + shift
}
export function move(s: Sequence, ids: string[], delta: number, to?: string): boolean {
  const list = ids.map((id) => ({ c: clipOf(s, id), t: trackOf(s, id) }))
  const dest = to ? s.tracks.find((t) => t.id === to) : undefined
  const changeTrack = !!dest && list.every((o) => o.t === list[0].t) && dest !== list[0]?.t
  if (
    !list.length ||
    !Number.isSafeInteger(delta) ||
    (to && !dest) ||
    (changeTrack && dest.locked) ||
    (!delta && !changeTrack)
  )
    return false
  if (
    list.some(
      ({ c, t }) =>
        !c || !t || t.locked || !validFrame(c.start + delta) || (changeTrack && !compatible(c.kind, dest)),
    )
  )
    return false
  for (const { c, t } of list) {
    if (c && t) {
      c.start += delta
      if (changeTrack) {
        t.clips = t.clips.filter((x) => x.id !== c.id)
        dest.clips.push(c)
      }
    }
  }
  return true
}
// Exchange adjacent, non-overlapping clips without changing their combined span.
// A pre-existing gap remains between the two after exchange.
export function reorder(t: Track, id: string, direction: -1 | 1): boolean {
  if (t.locked) return false
  const clips = [...t.clips].sort(byStart)
  const selected = clips.findIndex((c) => c.id === id)
  if (selected < 0) return false
  const i = selected + (direction === -1 ? -1 : 0)
  const a = clips[i],
    b = clips[i + 1]
  if (!a || !b || a.group || b.group || end(a) > b.start) return false
  if (clips.some((c) => c !== a && c !== b && end(c) > a.start && c.start < end(b))) return false
  const start = a.start
  a.start = end(b) - a.duration
  b.start = start
  return true
}
// Ripple removes the union of the requested intervals per track. A retained
// overlapping clip protects that interval from collapse.
export function remove(s: Sequence, ids: string[], ripple = false) {
  let n = 0
  for (const t of s.tracks) {
    if (t.locked) continue
    const deleted = t.clips.filter((c) => ids.includes(c.id)).sort(byStart)
    t.clips = t.clips.filter((c) => !ids.includes(c.id))
    n += deleted.length
    if (!ripple) continue
    const cuts: { start: number; end: number }[] = []
    for (const c of deleted) {
      const last = cuts.at(-1)
      if (last && c.start <= last.end) last.end = Math.max(end(c), last.end)
      else cuts.push({ start: c.start, end: end(c) })
    }
    for (const cut of cuts.reverse()) {
      const left = Math.max(cut.start, ...t.clips.filter((c) => c.start < cut.start).map(end))
      const right = Math.min(cut.end, ...t.clips.filter((c) => c.start >= cut.start).map((c) => c.start))
      if (right > left) for (const c of t.clips) if (c.start >= right) c.start -= right - left
    }
  }
  return n
}
export function closeGaps(t: Track) {
  if (t.locked) return
  let cursor = 0,
    shift = 0
  for (const c of [...t.clips].sort(byStart)) {
    shift += Math.max(0, c.start - shift - cursor)
    c.start -= shift
    cursor = Math.max(cursor, end(c))
  }
}
export function copyClips(s: Sequence, ids: string[]) {
  return s.tracks.flatMap((t) =>
    t.clips.filter((c) => ids.includes(c.id)).map((c) => ({ track: t.id, clip: structuredClone(c) })),
  )
}
export function paste(s: Sequence, copies: ReturnType<typeof copyClips>, frame: number) {
  if (!copies.length || !validFrame(frame)) return []
  const tracks = copies.map((copy) => s.tracks.find((t) => t.id === copy.track))
  if (tracks.some((t) => !t || t.locked)) return []
  const origin = Math.min(...copies.map((x) => x.clip.start))
  const groups = new Map<string, string>()
  return copies.map(({ clip }, i) => {
    const copy = cloneClip(clip)
    copy.start += frame - origin
    if (copy.group) {
      if (!groups.has(copy.group)) groups.set(copy.group, uid())
      copy.group = groups.get(copy.group)
    }
    tracks[i]?.clips.push(copy)
    return copy.id
  })
}
export type EditMode = 'move' | 'trim' | 'ripple' | 'roll' | 'slip' | 'slide'
export type EditGesture = {
  id: string
  ids: string[]
  mode: EditMode
  delta: number
  edge: 'left' | 'right'
  to?: string
}
// Roll and slide validate both neighbors on independent drafts before committing.
export function applyGesture(s: Sequence, assets: Asset[], op: EditGesture): boolean {
  const { id, ids, mode, delta, edge, to } = op
  const t = trackOf(s, id)
  if (!t || t.locked) return false
  if (mode === 'move') return move(s, ids, delta, to)
  const list = [...t.clips].sort(byStart)
  const i = list.findIndex((c) => c.id === id)
  const c = list[i]
  const cap = (x: Clip) => sourceLength(x, s, assets)
  if (mode === 'slip' || mode === 'trim') {
    // Detached A/V from one source must stay in sync when trimming or slipping
    // the linked pair. A selection of unrelated items remains independent.
    const aligned =
      c.group && c.assetId
        ? s.tracks.flatMap((track) =>
            track.clips
              .filter(
                (other) =>
                  other.group === c.group &&
                  other.assetId === c.assetId &&
                  other.start === c.start &&
                  other.duration === c.duration &&
                  other.offset === c.offset &&
                  other.speed === c.speed,
              )
              .map((item) => ({ track, item })),
          )
        : [{ track: t, item: c }]
    const edits = aligned.map(({ track, item }) => {
      if (track.locked) return
      const draft = structuredClone(item)
      const valid =
        mode === 'slip' ? slip(draft, delta * draft.speed, cap(draft)) : trim(draft, edge, delta, cap(draft))
      if (valid) return { item, draft }
    })
    if (edits.some((e) => !e)) return false
    for (const e of edits) if (e) Object.assign(e.item, e.draft)
    return true
  }
  if (mode === 'ripple') {
    const oldStart = c.start,
      stop = end(c)
    if (list.slice(i + 1).some((x) => x.start < stop)) return false
    if (!trim(c, edge, delta, cap(c))) return false
    c.start = oldStart
    for (const after of list.slice(i + 1)) after.start += edge === 'left' ? -delta : delta
    return true
  }
  const left = mode === 'slide' || edge === 'left' ? list[i - 1] : c
  const right = mode === 'slide' || edge === 'right' ? list[i + 1] : c
  if (
    !left ||
    !right ||
    end(left) !== (mode === 'slide' ? c.start : right.start) ||
    (mode === 'slide' && end(c) !== right.start)
  )
    return false
  const a = structuredClone(left),
    b = structuredClone(right)
  if (!trim(a, 'right', delta, cap(a)) || !trim(b, 'left', delta, cap(b))) return false
  Object.assign(left, a)
  Object.assign(right, b)
  if (mode === 'slide') c.start += delta
  return true
}
