import type { Lang } from './model'

// A deliberately small XML grammar. Original markup is never handed to a
// browser parser, appended to a DOM, opened as a URL, or saved to a project.
const ns = 'http://www.w3.org/2000/svg'
const bytes = 256 * 1024
const tags = new Map<string, string[]>([
  ['svg', []],
  ['g', []],
  ['rect', ['x', 'y', 'width', 'height', 'rx', 'ry']],
  ['ellipse', ['cx', 'cy', 'rx', 'ry']],
  ['circle', ['cx', 'cy', 'r']],
  ['line', ['x1', 'y1', 'x2', 'y2']],
  ['polyline', ['points']],
  ['polygon', ['points']],
])
function requireValid(condition: unknown): asserts condition {
  if (!condition) throw new Error('Unsupported SVG subset')
}
function numeric(s: string, min = -32768, max = 32768) {
  requireValid(s.length <= 24 && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s))
  const n = Number(s)
  requireValid(n >= min && n <= max)
  return n
}
function list(s: string) {
  const v = s.trim().replace(/\s+/g, ' ')
  requireValid(v.length <= 8192 && !/(^,|,$|, ?,)/.test(v))
  return v
    .replace(/ ?, ?/g, ' ')
    .split(' ')
    .map((x) => numeric(x))
}
function literalPaint(s: string) {
  const value = s.toLowerCase()
  requireValid(
    /^(?:none|transparent|black|white|red|green|blue|yellow|cyan|magenta|orange|purple|gray|grey|pink|lime|navy|teal|maroon|silver|olive|aqua|fuchsia|#(?:[a-f0-9]{3,4}|[a-f0-9]{6}|[a-f0-9]{8}))$/.test(
      value,
    ),
  )
  return value
}
function attrs(raw: string) {
  const scan = /\s+([A-Za-z][A-Za-z0-9-]{0,31})\s*=\s*(?:"([^"]*)"|'([^']*)')/y
  const data = new Map<string, string>()
  let pos = 0
  while (pos < raw.length) {
    scan.lastIndex = pos
    const match = scan.exec(raw)
    requireValid(match && !data.has(match[1]) && data.size < 22)
    data.set(match[1], match[2] ?? match[3])
    pos = scan.lastIndex
  }
  return data
}

export function geometricSVG(source: string) {
  requireValid(source.length > 0 && source.length <= bytes && !/[^\x09\x0a\x0d\x20-\x7e]/.test(source))
  const input = source
    .replace(/^<\?xml\s+version=(?:"1\.0"|'1\.0')(?:\s+encoding=(?:"UTF-8"|'UTF-8'))?\s*\?>/i, '')
    .trim()
  requireValid(!/[!?&]/.test(input))
  const normalized: string[] = [],
    stack: string[] = []
  let width = 0,
    height = 0,
    complexity = 0,
    points = 0,
    shapes = 0,
    pos = 0
  const token = /\s*<(\/?)([a-z]{1,10})([^<>]*)>/y
  while (pos < input.length) {
    token.lastIndex = pos
    const item = token.exec(input)
    requireValid(item)
    pos = token.lastIndex
    const [, closing, name, tail] = item
    const allow = tags.get(name)
    requireValid(allow)
    if (closing) {
      requireValid(!tail.trim() && stack.pop() === name)
      normalized.push('</' + name + '>')
      continue
    }
    requireValid(name === 'svg' ? normalized.length === 0 : stack.at(-1) === 'svg' || stack.at(-1) === 'g')
    requireValid(stack.length < 8 && ++complexity <= 256)
    const empty = tail.endsWith('/')
    const a = attrs((empty ? tail.slice(0, -1) : tail).trimEnd())
    const out = new Map<string, string | number>()
    if (name === 'svg') {
      requireValid(!empty && (!a.has('xmlns') || a.get('xmlns') === ns))
      requireValid(!a.has('version') || a.get('version') === '1.1')
      a.delete('xmlns')
      a.delete('version')
      out.set('xmlns', ns)
      let view: number[] | undefined
      if (a.has('viewBox')) {
        view = list(a.get('viewBox')!)
        requireValid(view.length === 4 && view[2] >= 1 && view[3] >= 1)
        out.set('viewBox', view.join(' '))
        a.delete('viewBox')
      }
      requireValid(a.has('width') === a.has('height'))
      width = a.has('width') ? numeric(a.get('width')!.replace(/px$/, ''), 1, 2048) : (view?.[2] ?? 0)
      height = a.has('height') ? numeric(a.get('height')!.replace(/px$/, ''), 1, 2048) : (view?.[3] ?? 0)
      requireValid([width, height].every((n) => Number.isInteger(n) && n > 0 && n <= 2048))
      out.set('width', width)
      out.set('height', height)
      a.delete('width')
      a.delete('height')
    } else if (name !== 'g') shapes++
    for (const [key, value] of a) {
      if (key === 'fill' || key === 'stroke') out.set(key, literalPaint(value))
      else if (key === 'stroke-width') out.set(key, numeric(value, 0, 256))
      else if (['opacity', 'fill-opacity', 'stroke-opacity'].includes(key)) out.set(key, numeric(value, 0, 1))
      else if (key === 'stroke-linecap' && ['butt', 'round', 'square'].includes(value)) out.set(key, value)
      else if (key === 'stroke-linejoin' && ['miter', 'round', 'bevel'].includes(value)) out.set(key, value)
      else if (key === 'fill-rule' && ['evenodd', 'nonzero'].includes(value)) out.set(key, value)
      else {
        requireValid(allow.includes(key))
        if (key === 'points') {
          const coords = list(value)
          requireValid(
            coords.length % 2 === 0 && coords.length >= (name === 'polygon' ? 6 : 4) && coords.length <= 512,
          )
          points += coords.length / 2
          requireValid(points <= 2048)
          out.set(key, coords.join(' '))
        } else {
          const positive = ['r', 'rx', 'ry', 'width', 'height'].includes(key)
          out.set(key, numeric(value, positive ? 0 : -32768))
        }
      }
    }
    if (name === 'rect') requireValid(out.get('width') && out.get('height'))
    if (name === 'ellipse') requireValid(out.get('rx') && out.get('ry'))
    if (name === 'circle') requireValid(out.get('r'))
    if (name === 'polygon' || name === 'polyline') requireValid(out.has('points'))
    // All names come from allowlists. Values are canonical numbers, enumerated
    // identifiers, literal colors or constants. No style, free text or reference.
    const attributes = Array.from(out, ([k, v]) => ' ' + k + '="' + v + '"').join('')
    normalized.push('<' + name + attributes + (empty ? '/>' : '>'))
    if (!empty) stack.push(name)
  }
  requireValid(!stack.length && shapes && width * height * (complexity + points / 8) <= 128 * 1024 * 1024)
  return { width, height, xml: normalized.join('') }
}

export async function rasterizeSVG(file: File, lang: Lang): Promise<File> {
  const problem = () =>
    new Error(
      lang === 'es'
        ? 'SVG no admitido. Usa figuras básicas sin estilos ni enlaces, hasta 256 KiB y 2048 px por lado, o importa un PNG.'
        : 'Unsupported SVG. Use basic shapes without styles or links, up to 256 KiB and 2048 px per side, or import a PNG.',
    )
  if (!/\.svg$/i.test(file.name) || !file.size || file.size > bytes) throw problem()
  let url = ''
  try {
    const clean = geometricSVG(new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()))
    const image = new Image()
    url = URL.createObjectURL(new Blob([clean.xml], { type: 'image/svg+xml' }))
    image.src = url
    await image.decode()
    requireValid(image.naturalWidth === clean.width && image.naturalHeight === clean.height)
    const canvas = document.createElement('canvas')
    canvas.width = clean.width
    canvas.height = clean.height
    canvas.getContext('2d')!.drawImage(image, 0, 0)
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    requireValid(png && png.size > 0 && png.type === 'image/png')
    const base = file.name
      .slice(0, -4)
      .replace(/[\\/\u202a-\u202e\u2066-\u2069]/gu, '')
      .slice(0, 230)
    return new File([png], base + '.svg.png', { type: 'image/png' })
  } catch {
    throw problem()
  } finally {
    if (url) URL.revokeObjectURL(url)
  }
}
