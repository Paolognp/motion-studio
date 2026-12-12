import {
  AudioBufferSource,
  AudioSampleSink,
  BlobSource,
  BufferTarget,
  CanvasSource,
  EncodedPacketSink,
  Input,
  MP3,
  MP4,
  Mp4OutputFormat,
  Output,
  Quality,
  VideoSampleSink,
  WAVE,
  WEBM,
  WebMOutputFormat,
  canEncodeAudio,
  canEncodeVideo,
} from 'mediabunny'
import { lengthOf, end, type Files, type Sequence, type Project, type Lang } from './model'
import { draw } from './composition'
import { Decoder } from './decoder'
import { mix } from './audio'

export type Format = 'webm' | 'mp4' | 'wav' | 'mp3' | 'gif'
export type ExportSettings = {
  format: Format
  width: number
  height: number
  fps: number
  from: number
  to: number
  codec: 'vp8' | 'vp9'
  videoKbps: number
  audioKbps: number
  sampleRate: number
  channels: 1 | 2
  audio: boolean
}
export type Stage = 'preparing' | 'mixing' | 'rendering' | 'encoding' | 'multiplexing' | 'validating'
export interface RenderProgress {
  stage: Stage
  frames: number
  total: number
  elapsed: number
}
export interface ExportResult {
  blob: Blob
  frames: number
  duration: number
  width: number
  height: number
  videoCodec: string
  audioCodec: string
  method: string
  peak: number
  decoded: boolean
}
export class ExportError extends Error {
  constructor(
    public es: string,
    en: string,
  ) {
    super(en)
  }
}
export const exportError = (e: unknown, lang: Lang) =>
  e instanceof ExportError && lang === 'es' ? e.es : e instanceof Error ? e.message : String(e)

export function defaultSettings(s: Sequence): ExportSettings {
  return {
    format: 'webm',
    width: s.width,
    height: s.height,
    fps: s.fps,
    from: 0,
    to: lengthOf(s),
    codec: 'vp8',
    videoKbps: Math.max(900, Math.round((s.width * s.height * s.fps) / 700000) * 100),
    audioKbps: 160,
    sampleRate: 48000,
    channels: 2,
    audio: true,
  }
}
export const soundOnly = (f: Format) => f === 'wav' || f === 'mp3'
export const frameCount = (s: Sequence, o: ExportSettings) =>
  soundOnly(o.format) ? 0 : Math.ceil(((o.to - o.from) * o.fps) / s.fps)
export const sampleFrame = (s: Sequence, o: ExportSettings, i: number) => o.from + (i * s.fps) / o.fps
const MiB = 1024 * 1024
const inRange = (n: number, a: number, b: number) => Number.isInteger(n) && n >= a && n <= b
const noVideo = new ExportError(
  'Codificador no disponible con estos ajustes. Prueba WebM VP8 a 720p en Chromium sobre HTTPS.',
  'Encoder unavailable. Try WebM VP8 at 720p in Chromium over HTTPS.',
)
export function preflight(p: Project, s: Sequence, files: Files, o: ExportSettings) {
  const video = !soundOnly(o.format)
  const clips = s.tracks.flatMap((t) => t.clips).filter((c) => c.start < o.to && end(c) > o.from)
  if (!clips.length || !inRange(o.from, 0, lengthOf(s) - 1) || !inRange(o.to, o.from + 1, lengthOf(s)))
    throw new ExportError(
      'Elige un intervalo válido con al menos un clip.',
      'Choose a valid range containing a clip.',
    )
  const audio =
    o.format !== 'gif' &&
    (o.audio || !video) &&
    clips.some((c) => c.kind === 'audio' || p.assets.find((a) => a.id === c.assetId)?.hasAudio)
  if (!video && !audio)
    throw new ExportError('No hay una fuente de audio en el intervalo.', 'No audio source in the range.')
  const missing = clips.find((c) => c.assetId && !files.has(c.assetId))
  if (missing) throw new ExportError('Vuelve a vincular ' + missing.name, 'Relink ' + missing.name)
  if (
    video &&
    (![o.width, o.height].every((v) => inRange(v, 16, 4096) && v % 2 === 0) ||
      o.width * o.height > 3840 * 2160)
  )
    throw new ExportError(
      'Usa dimensiones pares de 16 a 4096 px y un máximo de 8 294 400 píxeles.',
      'Use even dimensions from 16 to 4096 px with at most 8,294,400 pixels.',
    )
  if (video && (!inRange(o.fps, 1, 120) || !inRange(o.videoKbps, 100, 100000)))
    throw new ExportError(
      'Revisa los FPS (1–120) y el bitrate de video (100–100 000 kb/s).',
      'Check FPS (1–120) and video bitrate (100–100,000 kb/s).',
    )
  if (
    audio &&
    (!inRange(o.audioKbps, 32, 320) ||
      ![44100, 48000].includes(o.sampleRate) ||
      ![1, 2].includes(o.channels) ||
      (o.format === 'webm' && o.sampleRate !== 48000))
  )
    throw new ExportError(
      'Revisa el audio. Usa 48 kHz para Opus y 32–320 kb/s.',
      'Check audio. Use 48 kHz for Opus and 32–320 kb/s.',
    )
  const seconds = (o.to - o.from) / s.fps
  if (
    o.format === 'gif' &&
    (seconds > 30 ||
      o.width * o.height > 1280 * 720 ||
      o.fps > 30 ||
      frameCount(s, o) * o.width * o.height > 1280 * 720 * 300)
  )
    throw new ExportError(
      'GIF admite hasta 30 s, 720p, 30 FPS y 276 Mpx acumulados. Reduce el rango o la resolución.',
      'GIF limit is 30 s, 720p, 30 FPS and 276 cumulative megapixels. Reduce length or resolution.',
    )
  if ((audio && seconds * 8 * o.sampleRate > 192 * MiB) || (video && seconds * o.videoKbps * 125 > 480 * MiB))
    throw new ExportError(
      'El trabajo supera el presupuesto en memoria. Acorta el rango o reduce el bitrate.',
      'This job exceeds the memory budget. Shorten the range or reduce the bitrate.',
    )
  return { video, audio, seconds }
}

type Plan = {
  videoCodec: 'avc' | 'vp8' | 'vp9' | null
  audioCodec: 'opus' | 'aac' | null
  method: string
  post: 'mp3' | 'gif' | 'mp4' | 'mux' | null
}
const quality = (kbps: number) => new Quality({ bitrate: kbps * 1000 })
export async function probe(p: Project, s: Sequence, files: Files, o: ExportSettings): Promise<Plan> {
  const { audio, video } = preflight(p, s, files, o)
  if (!video) {
    if (o.format === 'mp3' && typeof WebAssembly === 'undefined') throw noVideo
    return {
      videoCodec: null,
      audioCodec: null,
      method: o.format === 'wav' ? 'PCM 16-bit' : 'PCM → FFmpeg · MP3',
      post: o.format === 'mp3' ? 'mp3' : null,
    }
  }
  const canVideo = (codec: 'avc' | 'vp8' | 'vp9') =>
    canEncodeVideo(codec, {
      width: o.width,
      height: o.height,
      frameRate: o.fps,
      quality: quality(o.videoKbps),
      latencyMode: 'quality',
    }).catch(() => false)
  const canAudio = (codec: 'aac' | 'opus') =>
    canEncodeAudio(codec, {
      sampleRate: o.sampleRate,
      numberOfChannels: o.channels,
      quality: quality(o.audioKbps),
    }).catch(() => false)
  const wasm = typeof WebAssembly !== 'undefined' && typeof Worker !== 'undefined'
  if (o.format === 'mp4' && (await canVideo('avc'))) {
    if (!audio || (await canAudio('aac')))
      return {
        videoCodec: 'avc',
        audioCodec: audio ? 'aac' : null,
        method: audio ? 'WebCodecs · H.264 + AAC' : 'WebCodecs · H.264',
        post: null,
      }
    if (wasm)
      return { videoCodec: 'avc', audioCodec: null, method: 'WebCodecs · H.264 + FFmpeg · AAC', post: 'mux' }
    throw noVideo
  }
  const post = o.format === 'mp4' || o.format === 'gif' ? o.format : null
  const videoCodec = post ? 'vp8' : o.codec
  if ((post && !wasm) || !(await canVideo(videoCodec))) throw noVideo
  if (audio && !(await canAudio('opus')))
    throw new ExportError(
      'Opus no está disponible. Prueba MP4 o desactiva el audio.',
      'Opus unavailable. Try MP4 or disable audio.',
    )
  return {
    videoCodec,
    audioCodec: audio ? 'opus' : null,
    method:
      'WebCodecs · ' +
      videoCodec.toUpperCase() +
      (audio ? ' + Opus' : '') +
      (post ? ' → FFmpeg · ' + post.toUpperCase() : ''),
    post,
  }
}

/** Stereo buses are downmixed before encoding. Include actual PCM peaks for clipping warnings. */
function samples(source: AudioBuffer, channels: number) {
  const l = source.getChannelData(0),
    r = source.numberOfChannels > 1 ? source.getChannelData(1) : l
  const buffer =
    channels === source.numberOfChannels
      ? source
      : new AudioBuffer({ length: source.length, numberOfChannels: channels, sampleRate: source.sampleRate })
  const mono = channels === 1 ? buffer.getChannelData(0) : null
  let peak = 0
  if (buffer !== source && channels === 2) {
    buffer.copyToChannel(l, 0)
    buffer.copyToChannel(r, 1)
  }
  for (let i = 0; i < l.length; i++) {
    if (mono) {
      mono[i] = (l[i] + r[i]) * 0.5
      peak = Math.max(peak, Math.abs(mono[i]))
    } else peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]))
  }
  return { buffer, peak }
}

export function pcmWav(b: AudioBuffer, signal?: AbortSignal): Blob {
  const channels = b.numberOfChannels,
    block = 2 * channels,
    size = b.length * block
  const out = new DataView(new ArrayBuffer(44 + size))
  const str = (p: number, s: string) => {
    for (let i = 0; i < s.length; i++) out.setUint8(p + i, s.charCodeAt(i))
  }
  str(0, 'RIFF')
  out.setUint32(4, size + 36, true)
  str(8, 'WAVEfmt ')
  out.setUint32(16, 16, true)
  out.setUint16(20, 1, true)
  out.setUint16(22, channels, true)
  out.setUint32(24, b.sampleRate, true)
  out.setUint32(28, b.sampleRate * block, true)
  out.setUint16(32, block, true)
  out.setUint16(34, 16, true)
  str(36, 'data')
  out.setUint32(40, size, true)
  for (let ch = 0; ch < channels; ch++) {
    signal?.throwIfAborted()
    const plane = b.getChannelData(ch)
    for (let i = 0; i < b.length; i++) {
      const v = Math.max(-1, Math.min(1, plane[i]))
      out.setInt16(44 + block * i + 2 * ch, Math.round(v * (v < 0 ? 32768 : 32767)), true)
    }
  }
  return new Blob([out], { type: 'audio/wav' })
}

async function verify(
  blob: Blob,
  o: ExportSettings,
  plan: Plan,
  total: number,
  audio: boolean,
  seconds: number,
  signal: AbortSignal,
) {
  const bad = new ExportError(
    'No se pudo confirmar el formato, las pistas o la duración.',
    'Could not verify format, tracks or duration.',
  )
  if (blob.size <= 40) throw bad
  if (o.format === 'gif') {
    const bytes = new Uint8Array(await blob.slice(0, 10).arrayBuffer())
    if (
      new TextDecoder().decode(bytes.slice(0, 3)) !== 'GIF' ||
      bytes[6] + 256 * bytes[7] !== o.width ||
      bytes[8] + 256 * bytes[9] !== o.height
    )
      throw bad
    const image = new Image()
    const url = URL.createObjectURL(blob)
    try {
      image.src = url
      await image.decode()
    } finally {
      URL.revokeObjectURL(url)
    }
    return { duration: seconds, videoCodec: 'gif', audioCodec: '', decoded: true }
  }
  const input = new Input({
    formats: [{ webm: WEBM, mp4: MP4, wav: WAVE, mp3: MP3 }[o.format]],
    source: new BlobSource(blob),
  })
  try {
    const video = await input.getPrimaryVideoTrack(),
      sound = await input.getPrimaryAudioTrack()
    if (Boolean(video) !== Boolean(total) || Boolean(sound) !== audio) throw bad
    let decoded = true
    const videoCodec = (await video?.getCodec()) || '',
      audioCodec = (await sound?.getCodec()) || ''
    if (video) {
      if (
        videoCodec !== (o.format === 'mp4' ? 'avc' : plan.videoCodec) ||
        (await video.getDisplayWidth()) !== o.width ||
        (await video.getDisplayHeight()) !== o.height
      )
        throw bad
      const stats = await video.computePacketStats()
      if (
        stats.packetCount !== total ||
        Math.abs((await video.computeDuration()) - total / o.fps) > Math.max(1 / o.fps, 0.04)
      )
        throw bad
      signal.throwIfAborted()
      if (await video.canDecode()) {
        const sample = await new VideoSampleSink(video).getSample((await video.getFirstTimestamp()) + 0.0001)
        if (!sample) throw bad
        sample.close()
      } else decoded = false
    }
    if (sound) {
      const expected = { webm: 'opus', mp4: 'aac', wav: 'pcm-s16', mp3: 'mp3' }[o.format]
      if (
        audioCodec !== expected ||
        (await sound.getNumberOfChannels()) !== o.channels ||
        (await sound.getSampleRate()) !== o.sampleRate ||
        Math.abs((await sound.computeDuration()) - seconds) > 0.12
      )
        throw bad
      if (o.format === 'webm' || o.format === 'mp4') {
        let previous = -Infinity
        for await (const packet of new EncodedPacketSink(sound).packets(undefined, undefined, {
          metadataOnly: true,
        })) {
          signal.throwIfAborted()
          if (packet.timestamp <= previous)
            throw new ExportError(
              'El codificador produjo marcas de audio repetidas. Prueba otro formato o navegador.',
              'The encoder returned repeated audio timestamps. Try another format or browser.',
            )
          previous = packet.timestamp
        }
      }
      if (await sound.canDecode()) {
        const sample = await new AudioSampleSink(sound).getSample(
          Math.max(0.0001, (await sound.getFirstTimestamp()) + 0.0001),
        )
        if (!sample) throw bad
        sample.close()
      } else decoded = false
    }
    return { duration: await input.computeDuration(), videoCodec, audioCodec, decoded }
  } finally {
    input.dispose()
  }
}

/** [from,to) is measured in sequence frames. Never advances a playback clock. */
export async function render(
  p: Project,
  s: Sequence,
  files: Files,
  o: ExportSettings,
  signal: AbortSignal = new AbortController().signal,
  progress: (p: RenderProgress) => void = () => {},
): Promise<ExportResult> {
  const started = performance.now(),
    total = frameCount(s, o)
  let done = 0
  const report = (stage: Stage) => {
    signal.throwIfAborted()
    progress({ stage, frames: done, total, elapsed: (performance.now() - started) / 1000 })
  }
  report('preparing')
  const plan = await probe(p, s, files, o)
  const { audio, seconds } = preflight(p, s, files, o)
  const { buffer, peak } = audio
    ? await (async () => {
        report('mixing')
        return samples(await mix({ ...s, sampleRate: o.sampleRate }, files, o.from, o.to, signal), o.channels)
      })()
    : { buffer: null, peak: 0 }
  signal.throwIfAborted()
  let blob: Blob
  if (plan.videoCodec) {
    await document.fonts.load('bold 14px "Inter Variable"')
    await document.fonts.ready
    signal.throwIfAborted()
    const canvas = document.createElement('canvas')
    canvas.width = o.width
    canvas.height = o.height
    const format = plan.videoCodec === 'avc' ? new Mp4OutputFormat() : new WebMOutputFormat()
    const target = new BufferTarget()
    const output = new Output({ format, target })
    const vs = new CanvasSource(canvas, {
      codec: plan.videoCodec,
      quality: quality(o.videoKbps),
      keyFrameInterval: 2,
      latencyMode: 'quality',
    })
    output.addVideoTrack(vs, { frameRate: o.fps })
    const as = plan.audioCodec
      ? new AudioBufferSource({ codec: plan.audioCodec, quality: quality(o.audioKbps) })
      : null
    if (as) output.addAudioTrack(as)
    const decoder = new Decoder(p, files, false)
    try {
      await output.start()
      if (as && buffer) {
        report('encoding')
        // Keep codec-frame boundaries explicit. Some implementations attach
        // a single input PTS to every packet produced from a long AudioBuffer.
        const step = plan.audioCodec === 'opus' ? 960 : 1024
        for (let i = 0; i < buffer.length; i += step) {
          signal.throwIfAborted()
          const chunk = new AudioBuffer({
            sampleRate: buffer.sampleRate,
            numberOfChannels: buffer.numberOfChannels,
            length: Math.min(step, buffer.length - i),
          })
          for (let ch = 0; ch < buffer.numberOfChannels; ch++)
            chunk.getChannelData(ch).set(buffer.getChannelData(ch).subarray(i, i + chunk.length))
          await as.add(chunk)
        }
        as.close()
      }
      report('rendering')
      let last = performance.now()
      for (let i = 0; i < total; i++) {
        signal.throwIfAborted()
        const frame = sampleFrame(s, o, i)
        const images = await decoder.sources(s, frame, signal)
        draw(canvas, s, frame, images)
        await vs.add(i / o.fps, 1 / o.fps)
        done++
        if (performance.now() - last > 65 || done === total) {
          report('rendering')
          await new Promise<void>((resolve) => setTimeout(resolve, 0))
          last = performance.now()
        }
      }
      vs.close()
      report('multiplexing')
      await output.finalize()
      if (!target.buffer) throw new ExportError('No se generó el archivo.', 'No output file.')
      blob = new Blob([target.buffer], { type: format.mimeType })
    } finally {
      decoder.close()
      canvas.width = canvas.height = 1
      if (output.state !== 'finalized') await output.cancel().catch(() => {})
    }
  } else if (buffer) {
    report('encoding')
    blob = pcmWav(buffer, signal)
  } else throw noVideo
  if (plan.post) {
    report(plan.post === 'mux' ? 'multiplexing' : 'encoding')
    const { transcode, joinMP4 } = await import('./ffmpeg')
    signal.throwIfAborted()
    if (plan.post === 'mux' && buffer) blob = await joinMP4(blob, pcmWav(buffer, signal), o.audioKbps, signal)
    else if (plan.post !== 'mux')
      blob = await transcode(blob, plan.post, {
        videoKbps: o.videoKbps,
        audioKbps: o.audioKbps,
        fps: o.fps,
        signal,
      })
  }
  report('validating')
  const info = await verify(blob, o, plan, total, audio, seconds, signal)
  signal.throwIfAborted()
  return {
    ...info,
    blob,
    method: plan.method,
    peak,
    frames: total,
    width: total ? o.width : 0,
    height: total ? o.height : 0,
  }
}
