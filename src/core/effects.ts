import { clamp, uid, type Effect } from './model'

type Spec = {
  es: string
  en: string
  min: number
  max: number
  initial: number
  step: number
  note: [string, string]
}

function spec(
  es: string,
  en: string,
  min: number,
  max: number,
  initial: number,
  note: [string, string],
  step = 0.01,
): Spec {
  return { es, en, min, max, initial, note, step }
}

export const effects: Record<string, Spec> = {
  brightness: spec('Brillo', 'Brightness', 0, 3, 1.1, [
    'Multiplica los canales RGB.',
    'Multiply the RGB channels.',
  ]),
  exposure: spec('Exposición', 'Exposure', -4, 4, 0.3, [
    'Ganancia de 2 elevada al valor.',
    'Gain of two raised to this power.',
  ]),
  contrast: spec('Contraste', 'Contrast', 0, 3, 1.2, [
    'Separa los tonos alrededor del gris medio.',
    'Expand values around middle gray.',
  ]),
  saturation: spec('Saturación', 'Saturation', 0, 3, 1.25, [
    'Cambia la intensidad de color.',
    'Adjust color intensity.',
  ]),
  temperature: spec('Temperatura', 'Temperature', -1, 1, 0.2, [
    'Equilibra el rojo y el azul.',
    'Balance red and blue.',
  ]),
  tint: spec('Matiz', 'Tint', -1, 1, 0.2, ['Equilibra el verde y el magenta.', 'Balance green and magenta.']),
  gamma: spec('Gamma', 'Gamma', 0.2, 3, 1.15, [
    'Ajusta los tonos medios mediante una potencia.',
    'Adjust midtones with a power curve.',
  ]),
  highlights: spec('Luces', 'Highlights', -1, 1, 0.15, [
    'Ajusta las zonas luminosas.',
    'Adjust bright regions.',
  ]),
  shadows: spec('Sombras', 'Shadows', -1, 1, 0.2, ['Ajusta las zonas oscuras.', 'Adjust dark regions.']),
  whites: spec('Blancos', 'Whites', -1, 1, 0.15, [
    'Ajusta los valores cercanos al blanco.',
    'Adjust near-white values.',
  ]),
  blacks: spec('Negros', 'Blacks', -1, 1, -0.15, [
    'Ajusta los valores cercanos al negro.',
    'Adjust near-black values.',
  ]),
  grayscale: spec('Monocromo', 'Grayscale', 0, 1, 1, ['Mezcla con luminancia.', 'Mix in luminance.']),
  sepia: spec('Sepia', 'Sepia', 0, 1, 0.8, ['Tonos cálidos envejecidos.', 'Apply warm antique tones.']),
  invert: spec('Invertir', 'Invert', 0, 1, 1, ['Mezcla con el negativo.', 'Mix in the image negative.']),
  blur: spec(
    'Desenfoque',
    'Blur',
    0,
    50,
    6,
    ['Radio en píxeles de la secuencia.', 'Radius in sequence pixels.'],
    0.5,
  ),
  sharpen: spec('Nitidez', 'Sharpen', 0, 3, 0.45, [
    'Acentúa las diferencias con píxeles vecinos.',
    'Emphasize local differences.',
  ]),
  vignette: spec('Viñeta', 'Vignette', 0, 1, 0.6, [
    'Atenúa los bordes del encuadre.',
    'Darken the frame edges.',
  ]),
  pixelate: spec(
    'Pixelar',
    'Pixelate',
    1,
    150,
    18,
    ['Tamaño del bloque en píxeles.', 'Block size in pixels.'],
    1,
  ),
  opacity: spec('Opacidad', 'Opacity', 0, 1, 0.7, [
    'Controla la cobertura de la capa.',
    'Adjust layer coverage.',
  ]),
  chroma: spec('Clave de color', 'Chroma key', 0, 1, 0.23, [
    'Distancia al color de fondo que se hará transparente.',
    'Distance from key color to remove.',
  ]),
}

export const makeEffect = (type: string): Effect => ({
  id: uid(),
  type,
  enabled: true,
  value: effects[type].initial,
  ...(type === 'chroma' ? { color: '#00ff00', softness: 0.12 } : {}),
})

export type Ctx = CanvasRenderingContext2D
export function surface(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas 2D unavailable')
  return ctx
}

// For platforms without Canvas.filter, use a separable box blur, averaging
// premultiplied colors to avoid black fringes at transparent edges.
function boxBlur(input: Uint8ClampedArray, w: number, h: number, radius: number) {
  const tmp = new Uint8ClampedArray(input.length)
  const count = 2 * radius + 1
  for (const horizontal of [true, false]) {
    const src = horizontal ? input : tmp,
      dest = horizontal ? tmp : input
    const n = horizontal ? w : h,
      lines = horizontal ? h : w
    const step = horizontal ? 4 : w * 4
    for (let j = 0; j < lines; j++) {
      const start = horizontal ? j * w * 4 : j * 4
      let r = 0,
        g = 0,
        b = 0,
        a = 0
      for (let i = -radius; i < n; i++) {
        if (i + radius < n) {
          const index = start + (i + radius) * step,
            alpha = src[index + 3]
          r += src[index] * alpha
          g += src[index + 1] * alpha
          b += src[index + 2] * alpha
          a += alpha
        }
        if (i > radius) {
          const index = start + (i - radius - 1) * step,
            alpha = src[index + 3]
          r -= src[index] * alpha
          g -= src[index + 1] * alpha
          b -= src[index + 2] * alpha
          a -= alpha
        }
        if (i >= 0) {
          const index = start + i * step
          dest[index] = a ? r / a : 0
          dest[index + 1] = a ? g / a : 0
          dest[index + 2] = a ? b / a : 0
          dest[index + 3] = a / count
        }
      }
    }
  }
}

function pixels(ctx: Ctx, e: Effect, v: number, scale: number) {
  const { width: w, height: h } = ctx.canvas
  const image = ctx.getImageData(0, 0, w, h)
  const data = image.data
  const src = e.type === 'sharpen' ? data.slice() : data
  const key = parseInt((e.color ?? '#00ff00').slice(1), 16)
  const kr = (key >> 16) & 255,
    kg = (key >> 8) & 255,
    kb = key & 255
  const feather = Math.max(0.001, e.softness ?? 0.1)
  const gamma = e.type === 'gamma' ? Array.from({ length: 256 }, (_, i) => 255 * (i / 255) ** (1 / v)) : []
  if (e.type === 'blur') boxBlur(data, w, h, Math.round(v * scale))
  else
    for (let i = 0; i < data.length; i += 4) {
      if (!src[i + 3]) continue
      const r = src[i],
        g = src[i + 1],
        b = src[i + 2]
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b
      let gain = 1,
        delta = 0
      switch (e.type) {
        case 'brightness':
          gain = v
          break
        case 'exposure':
          gain = 2 ** v
          break
        case 'contrast':
          gain = v
          delta = 127.5 * (1 - v)
          break
        case 'saturation':
          gain = v
          delta = l * (1 - v)
          break
        case 'grayscale':
          gain = 1 - v
          delta = l * v
          break
        case 'invert':
          gain = 1 - 2 * v
          delta = 255 * v
          break
        case 'temperature':
          data[i] = r + v * 60
          data[i + 2] = b - v * 60
          continue
        case 'tint':
          data[i] = r + v * 30
          data[i + 1] = g - v * 60
          data[i + 2] = b + v * 30
          continue
        case 'gamma':
          data[i] = gamma[r]
          data[i + 1] = gamma[g]
          data[i + 2] = gamma[b]
          continue
        case 'highlights':
          delta = 64 * v * (l / 255) ** 2
          break
        case 'shadows':
          delta = 64 * v * (1 - l / 255) ** 2
          break
        case 'whites':
          delta = 64 * v * (l / 255) ** 5
          break
        case 'blacks':
          delta = 64 * v * (1 - l / 255) ** 5
          break
        case 'sepia':
          data[i] = r + v * (0.393 * r + 0.769 * g + 0.189 * b - r)
          data[i + 1] = g + v * (0.349 * r + 0.686 * g + 0.168 * b - g)
          data[i + 2] = b + v * (0.272 * r + 0.534 * g + 0.131 * b - b)
          continue
        case 'vignette': {
          const x = (2 * (((i / 4) % w) + 0.5)) / w - 1,
            y = (2 * (Math.floor(i / 4 / w) + 0.5)) / h - 1
          gain = 1 - v * clamp((x * x + y * y - 0.2) / 1.5, 0, 1)
          break
        }
        case 'sharpen': {
          const x = (i / 4) % w
          if (i < 4 * w || i >= data.length - 4 * w || x === 0 || x === w - 1) continue
          for (let j = i; j < i + 3; j++)
            data[j] = src[j] + v * (4 * src[j] - src[j - 4] - src[j + 4] - src[j - w * 4] - src[j + w * 4])
          continue
        }
        case 'opacity':
          data[i + 3] *= v
          continue
        case 'chroma': {
          const d = Math.sqrt((r - kr) ** 2 + (g - kg) ** 2 + (b - kb) ** 2) / 441.673
          data[i + 3] *= clamp((d - v) / feather, 0, 1)
          continue
        }
        default:
          throw new Error('Unsupported effect: ' + e.type)
      }
      data[i] = r * gain + delta
      data[i + 1] = g * gain + delta
      data[i + 2] = b * gain + delta
    }
  ctx.putImageData(image, 0, 0)
}

/** Runs exactly one effect. Swap buffers only for raster passes needing a destination. */
export function applyEffect(input: Ctx, output: Ctx, e: Effect, value: number, scale: number) {
  const spec = Object.hasOwn(effects, e.type) ? effects[e.type] : undefined
  if (!spec) throw new Error('Unsupported effect: ' + e.type)
  const v = clamp(value, spec.min, spec.max)
  const { width: w, height: h } = input.canvas
  if (e.type === 'pixelate') {
    const px = Math.max(1, Math.round(v * scale))
    if (px === 1) return input
    const x = Math.ceil(w / px),
      y = Math.ceil(h / px)
    output.clearRect(0, 0, x, y)
    output.drawImage(input.canvas, 0, 0, x, y)
    input.clearRect(0, 0, w, h)
    input.save()
    input.imageSmoothingEnabled = false
    input.drawImage(output.canvas, 0, 0, x, y, 0, 0, w, h)
    input.restore()
    return input
  }
  if ('filter' in output) {
    const filter = (
      {
        brightness: 'brightness(' + v + ')',
        exposure: 'brightness(' + 2 ** v + ')',
        contrast: 'contrast(' + v + ')',
        saturation: 'saturate(' + v + ')',
        grayscale: 'grayscale(' + v + ')',
        invert: 'invert(' + v + ')',
        sepia: 'sepia(' + v + ')',
        blur: 'blur(' + v * scale + 'px)',
        opacity: 'opacity(' + v + ')',
      } as Record<string, string>
    )[e.type]
    if (filter) {
      output.clearRect(0, 0, w, h)
      output.save()
      output.filter = filter
      output.drawImage(input.canvas, 0, 0)
      output.restore()
      return output
    }
  }
  pixels(input, e, v, scale)
  return input
}
