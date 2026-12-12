import { clamp, end, type Clip, type Sequence, type Transition } from './model'
import { ease, valueAt } from './keys'
import { applyEffect, surface, type Ctx } from './effects'

// Two temporary surfaces per active output (program monitor, export). Weak keys
// let a discarded viewport and its intermediates be collected together.
const scratch = new WeakMap<HTMLCanvasElement, [Ctx, Ctx]>()
function buffers(canvas: HTMLCanvasElement): [Ctx, Ctx] {
  const { width: w, height: h } = canvas
  let pair = scratch.get(canvas)
  if (!pair) {
    pair = [surface(w, h), surface(w, h)]
    scratch.set(canvas, pair)
  } else
    for (const ctx of pair) {
      if (ctx.canvas.width !== w) ctx.canvas.width = w
      if (ctx.canvas.height !== h) ctx.canvas.height = h
    }
  return pair
}
type Rect = { w: number; h: number }
type Content = Rect & { shift?: number; paint: () => void }

function textContent(ctx: Ctx, c: Clip, f: number, size: number, width: number): Content {
  const font = [
    'Inter Variable',
    'IBM Plex Mono',
    'Arial',
    'Georgia',
    'serif',
    'sans-serif',
    'monospace',
  ].includes(c.font)
    ? c.font
    : 'Inter Variable'
  ctx.font = [
    c.italic ? 'italic' : 'normal',
    c.bold ? '700' : '400',
    size + 'px',
    font.includes(' ') ? '"' + font + '"' : font,
  ].join(' ')
  if ('letterSpacing' in ctx) ctx.letterSpacing = c.spacing + 'px'
  ctx.textBaseline = 'middle'
  ctx.textAlign = c.align
  const progress = clamp(f / Math.max(1, c.duration - 1), 0, 1)
  const text = c.shape === 'counter' ? String(Math.round((Number(c.text) || 0) * progress)) : c.text
  const lines = text.split('\n').flatMap((line) => {
    if (c.kind !== 'caption' || c.shape === 'typewriter' || ctx.measureText(line).width <= width * 0.86)
      return [line]
    const wrapped: string[] = []
    let current = ''
    for (const word of line.split(/\s+/)) {
      const next = current ? current + ' ' + word : word
      if (current && ctx.measureText(next).width > width * 0.86) {
        wrapped.push(current)
        current = word
      } else current = next
    }
    return [...wrapped, current]
  })
  const step = size * c.lineHeight
  const maxWidth = lines.reduce((n, line) => Math.max(n, ctx.measureText(line).width), 0)
  const w = maxWidth + 0.56 * size,
    h = lines.length * step + 0.25 * size
  const x = c.align === 'left' ? -maxWidth / 2 : c.align === 'right' ? maxWidth / 2 : 0
  return {
    w,
    h,
    shift: -x,
    paint: () => {
      ctx.fillStyle = c.bg
      ctx.fillRect(-w / 2, -h / 2, w, h)
      ctx.fillStyle = c.color
      ctx.strokeStyle = '#101018'
      ctx.lineJoin = 'round'
      ctx.lineWidth = 2 * c.stroke
      const glyphs = c.shape === 'typewriter' ? Array.from(text) : []
      const shown =
        c.shape === 'typewriter'
          ? glyphs
              .slice(0, Math.round(progress * glyphs.length))
              .join('')
              .split('\n')
          : lines
      shown.forEach((line, i) => {
        const y = step * (i - (lines.length - 1) / 2)
        if (c.stroke > 0) ctx.strokeText(line, x, y)
        ctx.fillText(line, x, y)
      })
    },
  }
}

function graphic(ctx: Ctx, c: Clip, t: number, w: number) {
  const r = w / 2
  ctx.beginPath()
  ctx.fillStyle = ctx.strokeStyle = c.color
  ctx.lineWidth = Math.max(2, w * 0.03)
  ctx.lineCap = 'round'
  switch (c.shape) {
    case 'circle':
      ctx.arc(0, 0, r, 0, Math.PI * 2)
      break
    case 'triangle':
      ctx.moveTo(0, -r)
      ctx.lineTo(r, r)
      ctx.lineTo(-r, r)
      break
    case 'arrow':
    case 'line':
      ctx.moveTo(-r, 0)
      ctx.lineTo(r, 0)
      if (c.shape === 'arrow') {
        ctx.moveTo(r * 0.65, -r * 0.35)
        ctx.lineTo(r, 0)
        ctx.lineTo(r * 0.65, r * 0.35)
      }
      ctx.stroke()
      return
    case 'bar':
      ctx.rect(-r, -r * 0.09, 2 * r * clamp(t / Math.max(1, c.duration - 1), 0, 1), 0.18 * r)
      break
    default:
      ctx.rect(-r, -r, w, w)
  }
  ctx.fill()
}

function content(ctx: Ctx, c: Clip, s: Sequence, t: number, source?: CanvasImageSource): Content {
  const size = Math.max(1, valueAt(c, 'fontSize', t))
  if (c.kind === 'caption' || c.kind === 'text') return textContent(ctx, c, t, size, s.width)
  if (c.kind === 'graphic') return { w: size, h: size, paint: () => graphic(ctx, c, t, size) }
  if (!source) throw new Error('Missing frame: ' + c.name)
  const sw =
    'videoWidth' in source
      ? source.videoWidth
      : 'displayWidth' in source
        ? source.displayWidth
        : 'naturalWidth' in source
          ? source.naturalWidth
          : Number(source.width)
  const sh =
    'videoHeight' in source
      ? source.videoHeight
      : 'displayHeight' in source
        ? source.displayHeight
        : 'naturalHeight' in source
          ? source.naturalHeight
          : Number(source.height)
  if (!sw || !sh) throw new Error('Invalid frame: ' + c.name)
  const fit = Math.min(s.width / sw, s.height / sh)
  const w = sw * fit,
    h = sh * fit
  return { w, h, paint: () => ctx.drawImage(source, -w / 2, -h / 2, w, h) }
}

function clipMask(ctx: Ctx, c: Clip, { w, h }: Rect) {
  ctx.beginPath()
  if (c.invert) ctx.rect(-w / 2, -h / 2, w, h)
  switch (c.mask) {
    case 'circle':
      ctx.moveTo(0.46 * Math.min(w, h), 0)
      ctx.arc(0, 0, 0.46 * Math.min(w, h), 0, Math.PI * 2)
      break
    case 'triangle':
      ctx.moveTo(0, -h * 0.45)
      ctx.lineTo(w * 0.45, h * 0.45)
      ctx.lineTo(-w * 0.45, h * 0.45)
      ctx.closePath()
      break
    default:
      ctx.rect(-w * 0.4, -h * 0.4, w * 0.8, h * 0.8)
  }
  ctx.clip('evenodd')
}

export function transitionAt(c: Clip, localFrame: number) {
  const state = { x: 0, y: 0, scale: 1, opacity: 1, wipe: 1, blur: 0, dip: '', dipAlpha: 0 }
  function apply(tr: Transition | undefined, pos: number, exit: boolean) {
    if (!tr || !tr.frames || pos >= tr.frames) return
    const u = ease(tr.ease, pos / tr.frames),
      d = 1 - u,
      sign = exit ? -1 : 1
    switch (tr.type) {
      case 'cross':
      case 'fade':
        state.opacity *= u
        break
      case 'left':
        state.x += d * sign
        break
      case 'right':
        state.x -= d * sign
        break
      case 'up':
        state.y += d * sign
        break
      case 'down':
        state.y -= d * sign
        break
      case 'wipe':
        state.wipe *= u
        break
      case 'zoom':
        state.scale *= u
        state.opacity *= u
        break
      case 'blur':
        state.blur += d * 28
        state.opacity *= u
        break
      case 'dipBlack':
      case 'dipWhite':
        state.dip = tr.type === 'dipBlack' ? '#000' : '#fff'
        state.dipAlpha = d
        break
      default:
        throw new Error('Unknown transition: ' + tr.type)
    }
  }
  apply(c.transition, localFrame, false)
  apply(c.out, c.duration - 1 - localFrame, true)
  return state
}

function paintLayer(
  ctx: Ctx,
  c: Clip,
  s: Sequence,
  t: number,
  source: CanvasImageSource | undefined,
  tr: ReturnType<typeof transitionAt>,
  scale: number,
  softMask: boolean,
) {
  const val = (prop: string) => valueAt(c, prop, t)
  ctx.save()
  ctx.translate(s.width / 2 + val('x') + s.width * tr.x, s.height / 2 + val('y') + s.height * tr.y)
  ctx.rotate((val('rotation') * Math.PI) / 180)
  const zoom = val('scale') * tr.scale
  ctx.scale(zoom * (c.flipX ? -1 : 1), zoom * val('scaleY') * (c.flipY ? -1 : 1))
  const item = content(ctx, c, s, t, source)
  if (item.shift) ctx.translate(item.shift, 0)
  const { w, h } = item
  if (c.cropL || c.cropT || c.cropB || c.cropR || tr.wipe < 1) {
    ctx.beginPath()
    ctx.rect(
      (c.cropL - 0.5) * w,
      (c.cropT - 0.5) * h,
      Math.max(0, 1 - c.cropL - c.cropR) * w * tr.wipe,
      Math.max(0, 1 - c.cropT - c.cropB) * h,
    )
    ctx.clip()
  }
  const matrix = ctx.getTransform()
  if (c.mask !== 'none' && !softMask) clipMask(ctx, c, item)
  if (c.shadow > 0) {
    ctx.shadowColor = 'rgba(0,0,0,.9)'
    ctx.shadowBlur = c.shadow * scale
    ctx.shadowOffsetY = c.shadow * scale * 0.35
  }
  item.paint()
  ctx.restore()
  return { matrix, item }
}

function renderClip(
  ctx: Ctx,
  s: Sequence,
  c: Clip,
  t: number,
  source: CanvasImageSource | undefined,
  scale: number,
) {
  const tr = transitionAt(c, t)
  const opacity = clamp(valueAt(c, 'opacity', t) * tr.opacity, 0, 1)
  if (!opacity || !tr.wipe || !tr.scale) return
  const feather = c.mask !== 'none' && c.feather > 0
  const { canvas } = ctx
  const w = canvas.width,
    h = canvas.height
  ctx.save()
  ctx.globalAlpha = opacity
  ctx.globalCompositeOperation = c.blend
  if (feather || tr.blur || c.effects.some((e) => e.enabled)) {
    const [a, b] = buffers(canvas)
    a.clearRect(0, 0, w, h)
    a.save()
    a.setTransform(ctx.getTransform())
    const { item, matrix } = paintLayer(a, c, s, t, source, tr, scale, feather)
    a.restore()
    if (feather) {
      b.clearRect(0, 0, w, h)
      b.save()
      b.setTransform(matrix)
      clipMask(b, c, item)
      b.fillStyle = '#fff'
      b.fillRect(-item.w / 2, -item.h / 2, item.w, item.h)
      b.restore()
      a.save()
      a.globalCompositeOperation = 'destination-in'
      if ('filter' in a) a.filter = 'blur(' + scale * c.feather + 'px)'
      else applyEffect(b, a, { id: '', type: 'blur', enabled: true, value: c.feather }, c.feather, scale)
      a.drawImage(b.canvas, 0, 0)
      a.restore()
    }
    let layer = a
    for (const e of c.effects)
      if (e.enabled)
        layer = applyEffect(layer, layer === a ? b : a, e, valueAt(c, 'fx:' + e.id, t, e.value), scale)
    if (tr.blur)
      layer = applyEffect(
        layer,
        layer === a ? b : a,
        { id: '', type: 'blur', enabled: true, value: tr.blur },
        tr.blur,
        scale,
      )
    ctx.resetTransform()
    ctx.drawImage(layer.canvas, 0, 0)
  } else paintLayer(ctx, c, s, t, source, tr, scale, false)
  ctx.restore()
  if (tr.dip) {
    ctx.save()
    ctx.globalAlpha = tr.dipAlpha
    ctx.fillStyle = tr.dip
    ctx.fillRect(0, 0, s.width, s.height)
    ctx.restore()
  }
}

/** Sources are keyed by clip id, since the same asset may appear twice at different times. */
export function draw(
  canvas: HTMLCanvasElement,
  s: Sequence,
  frame: number,
  sources: Map<string, CanvasImageSource>,
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D unavailable')
  const scale = Math.min(canvas.width / s.width, canvas.height / s.height)
  ctx.save()
  ctx.resetTransform()
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.translate((canvas.width - s.width * scale) / 2, (canvas.height - s.height * scale) / 2)
  ctx.scale(scale, scale)
  ctx.beginPath()
  ctx.rect(0, 0, s.width, s.height)
  ctx.clip()
  ctx.fillStyle = s.background
  ctx.fillRect(0, 0, s.width, s.height)
  try {
    for (let i = s.tracks.length - 1; i >= 0; i--) {
      const track = s.tracks[i]
      if (track.hidden) continue
      const visible = track.clips
        .filter((c) => c.kind !== 'audio' && frame >= c.start && frame < end(c))
        .sort((a, b) => a.start - b.start)
      for (const c of visible) renderClip(ctx, s, c, frame - c.start, sources.get(c.id), scale)
    }
  } catch (error) {
    // Invalid frames, unsupported effects or exhausted resources must stop export.
    // Reset any nested drawing state so later draws remain valid.
    canvas.width = canvas.width
    scratch.delete(canvas)
    throw error
  } finally {
    ctx.restore()
  }
}
