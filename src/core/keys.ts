import { clamp, uid, type Clip, type Ease, type Keyframe } from './model'

/** Apply the left key's ease to a normalized interval. */
export function ease(type: Ease, u: number) {
  const x = clamp(u, 0, 1)
  switch (type) {
    case 'hold':
      return +(x === 1)
    case 'in':
      return x * x
    case 'out':
      return x * (2 - x)
    case 'smooth':
      return x * x * (3 - 2 * x)
    default:
      return x
  }
}

export function baseValue(c: Clip, property: string): number {
  if (property === 'volume' || property === 'pan') return c.audio[property]
  if (property.startsWith('fx:')) return c.effects.find((e) => e.id === property.slice(3))?.value ?? 0
  const v = c[property as keyof Clip]
  return typeof v === 'number' ? v : 0
}

/** Local time is in sequence frames and may be fractional at a different output fps. */
export function valueAt(c: Clip, property: string, localFrame: number, base?: number) {
  let left: Keyframe | undefined, right: Keyframe | undefined
  for (const key of c.keys) {
    if (key.property !== property) continue
    if (key.frame <= localFrame) {
      if (!left || key.frame > left.frame) left = key
    } else if (!right || key.frame < right.frame) right = key
  }
  if (!left) return right?.value ?? base ?? baseValue(c, property)
  if (!right) return left.value
  return (
    left.value +
    (right.value - left.value) * ease(left.ease, (localFrame - left.frame) / (right.frame - left.frame))
  )
}

/** Non-mutating insert or replacement. Keep stable ids when editing keys in place. */
export function upsert(
  c: Clip,
  property: string,
  localFrame: number,
  value: number,
  curve?: Ease,
): Keyframe[] {
  const frame = clamp(Math.round(localFrame), 0, c.duration - 1)
  const before = c.keys.find((k) => k.property === property && k.frame === frame)
  return [
    ...c.keys.filter((k) => k !== before),
    {
      property,
      frame,
      value,
      id: before?.id ?? uid(),
      ease: curve ?? before?.ease ?? 'linear',
    },
  ].sort((a, b) => a.frame - b.frame)
}
