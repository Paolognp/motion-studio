import { artwork, type Scene } from './artwork'
import {
  makeProject,
  makeSequence,
  makeClip,
  makeTrack,
  uid,
  type Project,
  type Lang,
  type Files,
  type Clip,
  type Asset,
  type Track,
} from './model'

export type Copy = (es: string, en: string) => string
type Layout =
  'widescreen' | 'story' | 'square' | 'portrait' | 'lower' | 'split' | 'slideshow' | 'quote' | 'podcast'
export interface Template {
  scene: Scene
  next: Scene
  title: string
  subtitle: string
  ending: string
  label: string
  accent: string
  layout: Layout
  fps: number
  width: number
  height: number
  seconds: number
  variant: number
}

export function templates(t: Copy) {
  let variant = 0
  function design(
    label: string,
    scene: Scene,
    next: Scene,
    accent: string,
    title: string,
    subtitle: string,
    ending: string,
    layout: Layout = 'widescreen',
    seconds = 8,
  ): Template {
    const [width, height] =
      layout === 'story'
        ? [1080, 1920]
        : layout === 'square'
          ? [1080, 1080]
          : layout === 'portrait'
            ? [1080, 1350]
            : [1920, 1080]
    return {
      label,
      scene,
      next,
      accent,
      title,
      subtitle,
      ending,
      layout,
      seconds,
      width,
      height,
      fps: 30,
      variant: variant++,
    }
  }
  return [
    design(
      t('YouTube horizontal', 'YouTube widescreen'),
      'aurora',
      'dune',
      '#8fffe5',
      t('El norte', 'Up north'),
      t('CUADERNO DE VIAJE', 'TRAVEL JOURNAL'),
      t('Más allá del hielo', 'Beyond the ice'),
    ),
    design(
      'Instagram Reel',
      'spectrum',
      'prism',
      '#e7b8ff',
      t('Fluye', 'Flow'),
      t('EN MOVIMIENTO', 'IN MOTION'),
      t('Cambia el ritmo', 'Switch the tempo'),
      'story',
      6,
    ),
    design(
      t('Documental', 'Documentary'),
      'dune',
      'eclipse',
      '#ffe4aa',
      t('Arena', 'Sand'),
      t('TIERRA   /   CAP. 01', 'EARTH   /   EP. 01'),
      t('La última duna', 'The last dune'),
      'widescreen',
      10,
    ),
    design(
      t('Producto', 'Product showcase'),
      'prism',
      'spectrum',
      '#eaff9d',
      'Forma',
      t('NUEVA COLECCIÓN', 'NEW COLLECTION'),
      t('Descúbrela', 'Explore it'),
      'portrait',
    ),
    design(
      'YouTube Short',
      'sea',
      'aurora',
      '#ffd3a5',
      t('Mareas', 'Tides'),
      t('VIAJES EN 6 S', '6 S TRIPS'),
      t('Vuelve al mar', 'Back to the sea'),
      'story',
      6,
    ),
    design(
      'TikTok',
      'echo',
      'prism',
      '#ff985e',
      t('Pulso', 'Pulse'),
      t('DESAFÍO DE HOY', 'TODAY’S CHALLENGE'),
      t('Tu turno', 'Your turn'),
      'story',
      6,
    ),
    design(
      t('Empresa', 'Business deck'),
      'spectrum',
      'aurora',
      '#acd5ff',
      t('Perspectiva', 'Outlook'),
      t('ESTRATEGIA ANUAL', 'ANNUAL STRATEGY'),
      t('Próximos pasos', 'Next steps'),
      'widescreen',
      10,
    ),
    design(
      t('Clase', 'Education'),
      'eclipse',
      'aurora',
      '#ffb391',
      t('La luz', 'Light'),
      t('CIENCIA   /   UNIDAD 01', 'SCIENCE   /   UNIT 01'),
      t('El espectro', 'The spectrum'),
      'widescreen',
      10,
    ),
    design(
      t('Intro de canal', 'Channel intro'),
      'prism',
      'echo',
      '#dafca7',
      t('El estudio', 'The studio'),
      t('DISEÑO   /   ARTE', 'DESIGN   /   ART'),
      t('Empezamos', 'Let’s begin'),
      'widescreen',
      4,
    ),
    design(
      t('Cierre de canal', 'Channel outro'),
      'aurora',
      'sea',
      '#b8f9ff',
      t('Gracias', 'Thank you'),
      t('NOS VEMOS PRONTO', 'SEE YOU SOON'),
      t('Suscríbete', 'Subscribe'),
      'widescreen',
      6,
    ),
    design(
      t('Rótulo inferior', 'Lower third'),
      'sea',
      'dune',
      '#ffd6c8',
      'Alex Cruz',
      t('DIRECCIÓN', 'DIRECTOR'),
      'Sam Vega',
      'lower',
    ),
    design(
      t('Pódcast visual', 'Visual podcast'),
      'echo',
      'spectrum',
      '#ffaf81',
      t('Voces', 'Voices'),
      t('PÓDCAST   /   EP. 08', 'PODCAST   /   EP. 08'),
      t('En el aire', 'On air'),
      'podcast',
      12,
    ),
    design(
      t('Diapositivas', 'Slideshow'),
      'dune',
      'sea',
      '#ffd998',
      t('Verano', 'Summer'),
      t('POSTALES', 'POSTCARDS'),
      t('Invierno', 'Winter'),
      'slideshow',
      12,
    ),
    design(
      t('Motivación', 'Motivational'),
      'aurora',
      'eclipse',
      '#8cfaff',
      t('Respira', 'Breathe'),
      t('UN PASO A LA VEZ', 'ONE STEP AT A TIME'),
      t('Sigue adelante', 'Keep going'),
      'story',
    ),
    design(
      t('Frase destacada', 'Quote'),
      'sea',
      'aurora',
      '#f9c6de',
      t('“Todo viaje', '“Every journey'),
      t('EN POCAS PALABRAS', 'IN A FEW WORDS'),
      t('empieza aquí.”', 'starts here.”'),
      'quote',
    ),
    design(
      'Tutorial',
      'prism',
      'aurora',
      '#c8ffbe',
      t('Paso uno', 'Step one'),
      t('GUÍA PRÁCTICA', 'QUICK GUIDE'),
      t('Paso dos', 'Step two'),
      'widescreen',
      10,
    ),
    design(
      t('Pantalla dividida', 'Split screen'),
      'eclipse',
      'aurora',
      '#f1e0fc',
      t('Contrastes', 'Contrasts'),
      t('DOS PUNTOS DE VISTA', 'TWO PERSPECTIVES'),
      t('Luz y sombra', 'Light & shadow'),
      'split',
    ),
  ]
}

export function demoTemplate(t: Copy): Template {
  return {
    scene: 'eclipse',
    next: 'aurora',
    title: t('UMBRAL', 'THRESHOLD'),
    subtitle: t('UN VIAJE ORBITAL', 'AN ORBITAL JOURNEY'),
    ending: t('NUEVA LUZ', 'NEW LIGHT'),
    label: t('Umbral · Demo', 'Threshold · Demo'),
    accent: '#ffcd96',
    layout: 'widescreen',
    fps: 30,
    width: 1280,
    height: 720,
    seconds: 8,
    variant: 1,
  }
}

function animate(c: Clip, property: string, start: number, finish: number, last = c.duration - 1) {
  c.keys.push(
    { id: uid(), property, frame: 0, value: start, ease: 'smooth' },
    { id: uid(), property, frame: last, value: finish, ease: 'smooth' },
  )
}

export function arrange(template: Template, assets: Asset[], t: Copy): Project {
  const { width: w, height: h, layout, fps, seconds, title, subtitle, ending, accent } = template
  const s = makeSequence(t('Montaje principal', 'Main edit'), w, h, fps)
  const p = makeProject(template.label, s)
  p.assets = assets
  p.description = t('Plantilla editable de Motion Studio', 'Editable Motion Studio template')
  const total = seconds * fps
  const count = layout === 'slideshow' ? 3 : 2
  const duration = total / count
  const unit = Math.min(w, h)
  const heading = makeTrack('text', t('Título', 'Title'))
  const tag = makeTrack('text', t('Leyenda', 'Label'))
  const bar = makeTrack('graphic', t('Línea', 'Line'))
  const image = makeTrack('video', 'V1')
  const second = makeTrack('video', 'V2')
  const audio = makeTrack('audio', 'A1')
  const lower = layout === 'lower'
  const compact = w <= h
  const y = lower ? 0.269 * h : compact ? 0.2 * h : 0.188 * h
  const x = lower ? -0.286 * w : 0
  const fade = { type: 'fade', frames: 9, ease: 'smooth' as const }
  function picture(track: Track, index: number, start: number, len: number) {
    const asset = assets[index]
    const c = makeClip('image', asset.name, start, len, asset.id)
    animate(c, 'scale', index % 2 ? 1.13 : 1, index % 2 ? 1 : 1.13)
    track.clips.push(c)
    return c
  }
  if (layout === 'split') {
    const left = picture(image, 0, 0, total),
      right = picture(second, 1, 0, total)
    left.x = -w * 0.25
    right.x = w * 0.25
    left.cropL = right.cropL = left.cropR = right.cropR = 0.25
    // Precise half widths with no scale animation across the boundary.
    left.keys = []
    right.keys = []
  }
  const titles = count === 3 ? [title, t('Otoño', 'Fall'), ending] : [title, ending]
  titles.forEach((text, i) => {
    const start = i * duration
    if (layout !== 'split') {
      const base = picture(image, i, start, duration)
      if (i) base.transition = fade
      if (i !== count - 1) base.out = fade
    }
    const c = makeClip('text', text, start, duration)
    c.fontSize = Math.round(
      Math.min(unit * (lower ? 0.084 : 0.122), (w * (lower ? 0.58 : 1.14)) / text.length),
    )
    c.y = y
    c.x = x
    c.align = lower ? 'left' : 'center'
    c.bold = layout !== 'quote'
    c.italic = layout === 'quote'
    c.shadow = 3
    c.spacing = compact ? 1 : Math.round(unit * 0.006)
    animate(
      c,
      lower ? 'x' : 'y',
      lower ? x - w * 0.055 : y + unit * 0.025,
      lower ? x : y,
      Math.round(fps * 0.72),
    )
    if (i) c.transition = fade
    c.out = fade
    heading.clips.push(c)
    const detail = makeClip('text', subtitle, start, duration)
    detail.y = y + unit * (compact ? 0.128 : 0.107)
    detail.x = x
    detail.align = c.align
    detail.color = accent
    detail.fontSize = Math.round(unit * (compact ? 0.035 : 0.025))
    detail.spacing = Math.round(unit * (compact ? 0.004 : 0.007))
    detail.transition = { ...fade, frames: 18 }
    detail.out = fade
    tag.clips.push(detail)
    const line = makeClip('graphic', bar.name, start, duration)
    line.color = accent
    line.shape = 'line'
    line.y = y - unit * 0.103
    line.fontSize = Math.round(unit * 0.107)
    line.x = x
    animate(line, 'scale', 0.2, 1, Math.round(0.9 * fps))
    line.out = fade
    bar.clips.push(line)
    s.markers.push({
      id: uid(),
      name: text,
      frame: start,
      color: i ? '#73f3df' : accent,
      description: subtitle,
      category: t('Capítulos', 'Chapters'),
    })
  })
  const score = assets.find((a) => a.kind === 'audio')
  if (score) {
    const c = makeClip('audio', score.name, 0, total, score.id)
    c.audio.volume = 0.74
    c.audio.fadeIn = 5
    c.audio.fadeOut = 14
    audio.clips.push(c)
  }
  s.tracks = [heading, tag, bar, ...(layout === 'split' ? [second] : []), image, audio]
  p.thumb = assets[0]?.thumb
  return p
}

/** A short original synth cue. PCM16 mono, 120 BPM. */
export function scoreWav(seconds: number, variant: number) {
  const hz = 48000
  const length = Math.round(hz * seconds)
  const buffer = new ArrayBuffer(44 + length * 2)
  const view = new DataView(buffer)
  function ascii(at: number, label: string) {
    Array.from(label).forEach((char, j) => view.setUint8(at + j, char.charCodeAt(0)))
  }
  ascii(0, 'RIFF')
  view.setUint32(4, buffer.byteLength - 8, true)
  ascii(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, hz, true)
  view.setUint32(28, hz * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  ascii(36, 'data')
  view.setUint32(40, buffer.byteLength - 44, true)
  const mix = new Float32Array(length)
  function note(at: number, dur: number, pitch: number, level: number, release: number) {
    const first = Math.round(at * hz)
    const n = Math.min(length - first, Math.round(dur * hz))
    const omega = (Math.PI * 2 * 55 * 2 ** ((pitch + (variant % 5)) / 12)) / hz
    for (let k = 0; k < n; k++) {
      const envelope = Math.min(1, k / 1000, (n - k) / 1200) * Math.exp((-release * k) / hz)
      mix[first + k] += (Math.sin(omega * k) + 0.22 * Math.sin(omega * 2.004 * k)) * level * envelope
    }
  }
  const root = [0, -5, -2, -7]
  const melody = [24, 31, 36, 40, 26, 31, 35, 42, 24, 29, 33, 40, 28, 31, 38, 43]
  for (let bar = 0; bar < seconds / 2; bar++) {
    const pitch = root[bar % 4]
    note(bar * 2, 2, pitch, 0.21, 0.4)
    note(bar * 2, 2.8, pitch + 19, 0.08, 0.6)
  }
  for (let beat = 0; beat < seconds * 2; beat++) {
    const pitch = melody[beat % 16]
    note(beat * 0.5, 1.55, pitch, 0.202, 2.6)
    note(beat * 0.5 + 0.375, 0.8, pitch + 12, 0.055, 3.4)
  }
  for (let i = 0; i < length; i++)
    view.setInt16(44 + 2 * i, Math.round(32767 * mix[i] * Math.min(1, (length - i) / hz)), true)
  return buffer
}

export async function buildTemplate(template: Template, lang: Lang, t: Copy) {
  const { probe } = await import('./import')
  const files: Files = new Map()
  const assets: Asset[] = []
  async function include(file: File) {
    const asset = await probe(file, lang)
    assets.push(asset)
    files.set(asset.id, file)
  }
  const scenes: Scene[] = [template.scene, template.next]
  if (template.layout === 'slideshow') scenes.push('aurora')
  for (const [index, scene] of scenes.entries()) {
    const canvas = artwork(scene, template.width, template.height, template.variant + index)
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('JPEG'))), 'image/jpeg', 0.94),
    )
    canvas.width = 0
    await include(new File([blob], scene + '.jpg', { type: 'image/jpeg' }))
  }
  await include(
    new File([scoreWav(template.seconds, template.variant)], 'Solstice.wav', { type: 'audio/wav' }),
  )
  const project = arrange(template, assets, t)
  return { project, files }
}
