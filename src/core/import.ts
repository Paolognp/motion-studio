import {
  AudioBufferSink,
  BlobSource,
  CanvasSink,
  Input,
  MP4,
  QTFF,
  MATROSKA,
  WEBM,
  MP3,
  WAVE,
  OGG,
  ADTS,
  FLAC,
  MPEG_TS,
  type InputAudioTrack,
} from 'mediabunny'
import { uid, type Asset, type Lang } from './model'

// Explicit list of local containers. In particular, a playlist must not initiate network requests.
function openBlob(blob: Blob) {
  return new Input({
    source: new BlobSource(blob),
    formats: [MP4, QTFF, WEBM, MATROSKA, MP3, WAVE, OGG, ADTS, FLAC, MPEG_TS],
  })
}

const MiB = 1024 * 1024
const pcmLimit = 192 * MiB
const pcmCache = new Map<Blob, AudioBuffer | null>()
let cacheBytes = 0
let generation = 0
export function clearPCM() {
  pcmCache.clear()
  cacheBytes = 0
  generation++
}
export function pcmSize(b: AudioBuffer | null) {
  return b ? b.length * b.numberOfChannels * 4 : 0
}
function remember(blob: Blob, data: AudioBuffer | null) {
  while (pcmCache.size && (cacheBytes + pcmSize(data) > pcmLimit || pcmCache.size >= 64)) {
    const [key, old] = pcmCache.entries().next().value!
    cacheBytes -= pcmSize(old)
    pcmCache.delete(key)
  }
  if (!pcmCache.has(blob)) {
    pcmCache.set(blob, data)
    cacheBytes += pcmSize(data)
  }
}
class MediaError extends Error {}
function issue(lang: Lang, es: string, en: string) {
  return new MediaError(lang === 'es' ? es : en)
}

async function decodeTrack(
  blob: Blob,
  audio: InputAudioTrack,
  origin: number,
  duration: number,
  lang: Lang,
  signal?: AbortSignal,
) {
  const rate = await audio.getSampleRate()
  const channels = await audio.getNumberOfChannels()
  const length = Math.ceil(duration * rate)
  if (!(
    rate >= 8000 &&
    rate <= 96000 &&
    channels >= 1 &&
    channels <= 8 &&
    length > 0 &&
    length * channels * 4 <= pcmLimit
  ))
    throw issue(
      lang,
      'Audio demasiado largo o formato PCM fuera de rango. Recorta el archivo o conviértelo a estéreo.',
      'Audio too long or PCM format out of range. Trim the file or convert to stereo.',
    )
  signal?.throwIfAborted()
  if (await audio.canDecode()) {
    const sink = new AudioBufferSink(audio)
    let output: AudioBuffer | undefined,
      written = 0
    for await (const { buffer, timestamp } of sink.buffers()) {
      signal?.throwIfAborted()
      const hz = buffer.sampleRate
      if (!output) {
        const samples = Math.ceil(duration * hz)
        if (samples * buffer.numberOfChannels * 4 > pcmLimit)
          throw issue(lang, 'Se excede el límite de PCM.', 'Decoded PCM exceeds the memory limit.')
        output = new AudioBuffer({
          sampleRate: hz,
          length: samples,
          numberOfChannels: buffer.numberOfChannels,
        })
      }
      if (hz !== output.sampleRate || buffer.numberOfChannels !== output.numberOfChannels)
        throw issue(
          lang,
          'Cambian los canales o la frecuencia durante el archivo.',
          'Audio format changes inside this file.',
        )
      // Matroska often rounds timestamps to milliseconds. Avoid introducing periodic
      // gaps or overlaps while preserving genuine discontinuities and A/V offsets.
      let at = Math.round((timestamp - origin) * hz)
      if (written && Math.abs(at - written) <= Math.ceil(hz / 1000)) at = written
      if (at >= output.length) break
      if (at + buffer.length <= 0) continue
      for (let ch = 0; ch < output.numberOfChannels; ch++) {
        const src = buffer
          .getChannelData(ch)
          .subarray(Math.max(0, -at), Math.min(buffer.length, output.length - at))
        output.getChannelData(ch).set(src, Math.max(0, at))
      }
      written = at + buffer.length
    }
    if (output && written > 0) return output
  }

  // Native fallback is bounded because decodeAudioData requires the whole file.
  if (blob.size <= 64 * MiB && Math.abs((await audio.getFirstTimestamp()) - origin) < 0.05) {
    try {
      const context = new OfflineAudioContext(1, 1, rate)
      const decoded = await context.decodeAudioData(await blob.arrayBuffer())
      signal?.throwIfAborted()
      if (pcmSize(decoded) <= pcmLimit) return decoded
    } catch {
      signal?.throwIfAborted()
    }
  }
  throw issue(
    lang,
    'El navegador no puede decodificar la pista de audio. Convierte el archivo a WAV o WebM con Opus.',
    'Cannot decode this audio track. Convert to WAV or WebM with Opus.',
  )
}

async function inspect(blob: Blob, lang: Lang, signal?: AbortSignal, asset?: Asset) {
  const input = openBlob(blob)
  const dispose = () => input.dispose()
  signal?.addEventListener('abort', dispose, { once: true })
  try {
    const video = await input.getPrimaryVideoTrack()
    const audio = await input.getPrimaryAudioTrack()
    if (!video && !audio) throw issue(lang, 'No hay pistas compatibles.', 'No supported tracks.')
    const main = (video ?? audio)!
    const origin = await main.getFirstTimestamp()
    const duration = (await main.computeDuration()) - origin
    if (!(duration > 0 && Number.isFinite(duration)))
      throw issue(lang, 'Duración no válida.', 'Invalid duration.')
    if (asset) {
      asset.duration = duration
      asset.kind = video ? 'video' : 'audio'
      asset.codec = (await main.getCodec()) ?? undefined
      asset.hasAudio = !!audio
      if (video) {
        asset.width = await video.getDisplayWidth()
        asset.height = await video.getDisplayHeight()
        checkDimensions(asset.width, asset.height, lang)
        const fps = (await video.computePacketStats(120)).averagePacketRate
        if (Number.isFinite(fps) && fps > 0) asset.fps = Number(fps.toFixed(3))
        if (!(await video.canDecode()))
          throw issue(
            lang,
            'El navegador no admite este códec de video. Prueba convertir a WebM/VP8.',
            'Unsupported video codec. Try converting to WebM/VP8.',
          )
        const sink = new CanvasSink(video, { width: 240, height: 136, fit: 'contain', poolSize: 1 })
        const sample = await sink.getCanvas(origin + Math.min(0.35, duration / 5))
        if (!sample) throw issue(lang, 'No se pudo leer el video.', 'Failed to read the video.')
        asset.thumb = thumbnail(sample.canvas, 240, 136)
      }
      if (audio) {
        asset.sampleRate = await audio.getSampleRate()
        asset.channels = await audio.getNumberOfChannels()
      }
    }
    if (!audio) return null
    return await decodeTrack(blob, audio, origin, duration, lang, signal)
  } finally {
    signal?.removeEventListener('abort', dispose)
    input.dispose()
  }
}

export async function loadPCM(blob: Blob, signal?: AbortSignal): Promise<AudioBuffer | null> {
  signal?.throwIfAborted()
  if (pcmCache.has(blob)) {
    const data = pcmCache.get(blob)!
    pcmCache.delete(blob)
    pcmCache.set(blob, data)
    return data
  }
  const epoch = generation
  const data = await inspect(
    blob,
    typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'es',
    signal,
  )
  signal?.throwIfAborted()
  if (epoch === generation) remember(blob, data)
  return data
}

function checkDimensions(w: number, h: number, lang: Lang) {
  if (!(w > 0 && h > 0 && w <= 16384 && h <= 16384 && w * h <= 40000000))
    throw issue(
      lang,
      'Dimensiones no válidas o superiores a 40 MP.',
      'Invalid dimensions or more than 40 MP.',
    )
}
function thumbnail(image: CanvasImageSource, w: number, h: number) {
  const canvas = document.createElement('canvas')
  const scale = Math.min(240 / w, 136 / h)
  canvas.width = Math.max(1, Math.round(w * scale))
  canvas.height = Math.max(1, Math.round(h * scale))
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.8)
}

export function peakWave(buffer: AudioBuffer) {
  const count = Math.min(8192, Math.max(128, Math.ceil(buffer.duration * 80)), buffer.length)
  const peaks = new Float32Array(count)
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch)
    for (let i = 0; i < count; i++) {
      let peak = peaks[i]
      const stop = Math.floor(((i + 1) * data.length) / count)
      for (let j = Math.floor((i * data.length) / count); j < stop; j++) {
        const value = Math.abs(data[j])
        if (Number.isFinite(value) && value > peak) peak = value
      }
      peaks[i] = peak
    }
  }
  return Array.from(peaks, (v) => Math.round(v * 10000) / 10000)
}

function audioThumbnail(peaks: number[]) {
  const canvas = document.createElement('canvas')
  canvas.width = 240
  canvas.height = 136
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#10242e'
  ctx.fillRect(0, 0, 240, 136)
  ctx.fillStyle = '#347b80'
  ctx.fillRect(0, 68, 240, 1)
  ctx.fillStyle = '#58dfca'
  for (let i = 0; i < 80; i++) {
    const left = Math.floor((i * peaks.length) / 80),
      right = Math.ceil(((i + 1) * peaks.length) / 80)
    const height = Math.round(54 * Math.min(1, Math.max(...peaks.slice(left, right))))
    ctx.fillRect(3 * i, 68 - height, 2, 2 * height)
  }
  return canvas.toDataURL('image/png')
}

export async function probe(file: File, lang: Lang = 'es'): Promise<Asset> {
  if (!file.size || file.size > 1024 * MiB)
    throw issue(lang, 'Archivo vacío o superior a 1 GiB.', 'File is empty or exceeds 1 GiB.')
  const asset: Asset = {
    id: uid(),
    name: file.name.replace(/[\u202a-\u202e\u2066-\u2069]/gu, '').slice(0, 240) || 'Media',
    size: file.size,
    mime: file.type,
    duration: 0,
    width: 0,
    height: 0,
    date: Date.now(),
    hasAudio: false,
    kind: 'image',
  }
  const header = new Uint8Array(await file.slice(0, 32).arrayBuffer())
  const bytes = String.fromCharCode(...header)
  if (/\.svgz?$/i.test(file.name) || file.type === 'image/svg+xml' || /^\s*</.test(bytes))
    throw issue(
      lang,
      'Para evitar contenido activo, convierte el SVG a PNG antes de importarlo.',
      'To avoid active content, convert SVG to PNG before importing.',
    )
  const format = bytes.startsWith('\x89PNG')
    ? 'png'
    : bytes.startsWith('\xff\xd8\xff')
      ? 'jpeg'
      : bytes.startsWith('GIF8')
        ? 'gif'
        : bytes.startsWith('RIFF') && bytes.slice(8, 12) === 'WEBP'
          ? 'webp'
          : null
  if (format) {
    const image = await createImageBitmap(file).catch(() => {
      throw issue(lang, 'Imagen dañada o incompatible.', 'Corrupt or unsupported image.')
    })
    try {
      checkDimensions(image.width, image.height, lang)
      asset.mime = 'image/' + format
      asset.codec = format
      asset.width = image.width
      asset.height = image.height
      asset.duration = 5
      asset.thumb = thumbnail(image, image.width, image.height)
    } finally {
      image.close()
    }
  } else {
    const epoch = generation
    let data: AudioBuffer | null
    try {
      data = await inspect(file, lang, undefined, asset)
    } catch (error) {
      if (error instanceof MediaError) throw error
      throw issue(
        lang,
        'Medio incompatible o dañado. Prueba convertirlo a WebM o WAV.',
        'Damaged or unsupported media. Try converting to WebM or WAV.',
      )
    }
    if (epoch === generation) remember(file, data)
    if (data) {
      asset.wave = peakWave(data)
      asset.thumb ??= audioThumbnail(asset.wave)
    }
  }
  return asset
}
export { rasterizeSVG } from './svg'
