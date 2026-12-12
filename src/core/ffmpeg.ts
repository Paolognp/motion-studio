/**
 * One isolated WASM worker per request. WORKERFS keeps source blobs read-only
 * and avoids the extra input copy; the output lives in MEMFS until termination.
 * No user-controlled paths, filters, URLs or raw FFmpeg arguments.
 */
export type Format = 'mp4' | 'webm' | 'mp3' | 'wav' | 'gif' | 'png' | 'jpg' | 'flac' | 'ogg'
export type Operation =
  | 'convert'
  | 'compress'
  | 'extract'
  | 'audio'
  | 'trim'
  | 'concat'
  | 'gif'
  | 'frame'
  | 'resize'
  | 'aspect'
  | 'thumb'
  | 'mute'
  | 'combine'
  | 'proxy'
  | 'mux'
interface Options {
  signal?: AbortSignal
  onTime?: (seconds: number) => void
  videoKbps?: number
  audioKbps?: number
  fps?: number
}
export interface ToolOptions extends Options {
  op: Operation
  format: Format
  start?: number
  duration?: number
  width?: number
  height?: number
  rate?: number
}
interface StreamInfo {
  codec_name: string
  codec_type: string
  width?: number
  height?: number
  sample_rate?: string
  channels?: number
  duration?: string
  avg_frame_rate?: string
}
interface Probe {
  streams: StreamInfo[]
  format: { duration?: string; format_name: string }
}
const mime = {
  mp4: 'video/mp4',
  webm: 'video/webm',
  gif: 'image/gif',
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  flac: 'audio/flac',
  ogg: 'audio/ogg',
  png: 'image/png',
  jpg: 'image/jpeg',
}
export const ffLimit = 512 * 1024 * 1024
function check(n: number, low: number, high: number) {
  if (!Number.isFinite(n) || n < low || n > high) throw new RangeError(`FFmpeg · ${n} ∉ [${low}, ${high}]`)
  return n
}
function dim(n: number) {
  const x = check(n, 16, 4096)
  if (x % 2) throw new RangeError('FFmpeg · 2 × n px')
  return x
}
function videoEncoder(format: Format, kbps: number) {
  const codec =
    format === 'webm'
      ? ['libvpx', '-deadline', 'realtime', '-cpu-used', '6']
      : ['libx264', '-preset', 'veryfast']
  return ['-c:v', ...codec, '-b:v', kbps + 'k', '-pix_fmt', 'yuv420p', '-threads', '1']
}
function audioEncoder(format: Format, kbps: number, rate?: number) {
  const encoders: Partial<Record<Format, string>> = {
    wav: 'pcm_s16le',
    flac: 'flac',
    mp3: 'libmp3lame',
    webm: 'libvorbis',
    ogg: 'libvorbis',
    mp4: 'aac',
  }
  const codec = encoders[format]
  if (!codec) throw new Error('FFmpeg · audio')
  const bitrate = ['wav', 'flac'].includes(format) ? [] : ['-b:a', kbps + 'k']
  const ar = codec === 'libvorbis' ? 48000 : rate
  return ['-c:a', codec, ...bitrate, ...(ar ? ['-ar', String(check(ar, 8000, 96000))] : [])]
}
const input = (i: number) => '/input/media' + i
const video = (info: Probe) => info.streams.find((s) => s.codec_type === 'video')
const audio = (info: Probe) => info.streams.find((s) => s.codec_type === 'audio')

/** Pure command builder. ffprobe metadata determines optional stream routing. */
export function commands(config: ToolOptions, infos: Probe[]) {
  const { op, format } = config
  if (!Object.hasOwn(mime, format)) throw new Error('FFmpeg · format')
  const out = 'result.' + format
  const start = check(config.start ?? 0, 0, 86400)
  const range = config.duration !== undefined ? ['-t', String(check(config.duration, 0.001, 86400))] : []
  const offset = start ? ['-ss', String(start)] : []
  const inputs = infos.flatMap((_, i) => ['-protocol_whitelist', 'file', '-i', input(i)])
  const vk = Math.round(check(config.videoKbps ?? 3000, 32, 100000))
  const ak = Math.round(check(config.audioKbps ?? 160, 16, 320))
  const fps = check(config.fps ?? 30, 1, 120)
  const first = infos[0],
    second = infos[1]
  const stream = video(first)
  const safe = ['-map_metadata', '-1', '-map_chapters', '-1']
  if (op === 'audio' || op === 'extract') {
    const track = audio(first)
    if (!track) throw new Error('FFmpeg · 0:a')
    const seconds = config.duration ?? Number(track.duration ?? first.format.duration)
    if (
      format === 'wav' &&
      seconds * (track.channels ?? 2) * (config.rate ?? Number(track.sample_rate)) * 2 > ffLimit
    )
      throw new RangeError('WAV · >512 MiB')
    return [
      [
        ...offset,
        ...inputs,
        ...range,
        '-map',
        '0:a:0',
        ...safe,
        ...audioEncoder(format, ak, config.rate),
        out,
      ],
    ]
  }
  if (!stream) throw new Error('FFmpeg · 0:v')
  if (op === 'frame' || op === 'thumb') {
    const scale = op === 'thumb' ? ['-vf', `scale=${dim(config.width ?? 480)}:-2`] : []
    return [
      [
        ...offset,
        ...inputs,
        '-map',
        '0:v:0',
        ...safe,
        '-frames:v',
        '1',
        ...scale,
        '-c:v',
        format === 'png' ? 'png' : 'mjpeg',
        out,
      ],
    ]
  }
  if (op === 'gif') {
    const targetWidth = config.width ?? stream.width ?? 0
    const targetHeight = ((stream.height ?? 0) * targetWidth) / (stream.width ?? 1)
    const seconds = config.duration ?? Number(stream.duration ?? first.format.duration)
    if (
      targetHeight * targetWidth > 2_073_600 ||
      seconds > 30.2 ||
      fps * seconds * targetHeight * targetWidth > 300_000_000
    )
      throw new RangeError('GIF · 30 s / 300 Mpx')
    // Two passes avoid buffering the entire sequence behind a split filter.
    const scale = config.width ? ',scale=' + dim(config.width) + ':-2:flags=lanczos' : ''
    const filter = `fps=${fps}${scale}`
    const trim = config.duration === undefined ? '' : ',trim=duration=' + config.duration
    return [
      [
        ...offset,
        ...inputs,
        '-an',
        '-vf',
        filter + trim + ',palettegen=stats_mode=diff',
        '-frames:v',
        '1',
        'palette.png',
      ],
      [
        ...offset,
        ...inputs,
        '-i',
        'palette.png',
        ...range,
        '-filter_complex',
        `[0:v]${filter}[v];[v][1:v]paletteuse=dither=bayer:bayer_scale=4`,
        '-an',
        '-loop',
        '0',
        out,
      ],
    ]
  }
  if (!['mp4', 'webm'].includes(format)) throw new Error('FFmpeg · container')
  let enc = videoEncoder(format, vk)
  const mux = format === 'mp4' ? ['-movflags', '+faststart'] : []
  let maps = ['-map', '0:v:0']
  let withAudio = !!audio(first)
  let filters = ['-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2']
  if (op === 'concat' || op === 'aspect' || op === 'resize') {
    const w = dim(config.width ?? 1280),
      h = dim(config.height ?? 720)
    if (w * h > 9_000_000) throw new RangeError('FFmpeg · >9 Mpx')
    const fit = `scale=${w}:${h}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2,setsar=1`
    filters = ['-vf', op === 'resize' ? `scale=${w}:${h},setsar=1` : fit]
    if (op === 'concat') {
      if (!second || !video(second)) throw new Error('FFmpeg · 1:v')
      withAudio = withAudio || !!audio(second)
      const chains: string[] = []
      for (let i = 0; i < 2; i++) {
        const media = infos[i]
        chains.push(`[${i}:v:0]${fit},fps=${fps},setpts=PTS-STARTPTS[v${i}]`)
        if (withAudio) {
          const d = check(Number(video(media)?.duration ?? media.format.duration), 0.001, 86400)
          const src = audio(media)
            ? `[${i}:a:0]aformat=sample_rates=48000:channel_layouts=stereo,apad=whole_dur=${d}`
            : `anullsrc=r=48000:cl=stereo:d=${d}`
          chains.push(`${src},atrim=duration=${d},asetpts=PTS-STARTPTS[a${i}]`)
        }
      }
      chains.push(
        withAudio ? '[v0][a0][v1][a1]concat=n=2:v=1:a=1[joined][a]' : '[v0][v1]concat=n=2:v=1:a=0[joined]',
      )
      chains.push(`[joined]fps=${fps},settb=1/${fps}[v]`)
      filters = ['-filter_complex', chains.join(';'), '-r', String(fps)]
      maps = ['-map', '[v]', ...(withAudio ? ['-map', '[a]'] : [])]
    }
  }
  if (op === 'proxy') {
    const h = dim(config.height ?? 360)
    if (h > (stream.height ?? 0) && h > (stream.width ?? 0)) throw new Error('FFmpeg · proxy ↑')
    filters = [
      '-vf',
      `scale=-2:min(ih\\,${h}):flags=fast_bilinear,pad=ceil(iw/2)*2:ceil(ih/2)*2`,
      '-g',
      '12',
      '-vsync',
      '0',
    ]
    withAudio = false
  }
  if (op === 'mute') withAudio = false
  if (op === 'combine' || op === 'mux') {
    if (!second || !audio(second)) throw new Error('FFmpeg · 1:a')
    maps.push('-map', '1:a:0')
    withAudio = true
    if (op === 'mux') {
      if (stream.codec_name !== 'h264' || format !== 'mp4') throw new Error('FFmpeg · H.264')
      filters = []
      enc = ['-c:v', 'copy']
    } else {
      filters.push('-af', 'apad', '-shortest')
    }
  } else if (withAudio && op !== 'concat') maps.push('-map', '0:a:0')
  const soundtrack = withAudio ? audioEncoder(format, ak, config.rate) : ['-an']
  return [[...offset, ...inputs, ...range, ...filters, ...maps, ...safe, ...enc, ...soundtrack, ...mux, out]]
}

export async function runTool(sources: Blob[], options: ToolOptions) {
  const { signal, format, op, onTime } = options
  signal?.throwIfAborted()
  if (!sources.length || sources.length > 2 || sources.some((b) => !b.size)) throw new Error('FFmpeg · 0 B')
  if (sources.reduce((sum, b) => sum + b.size, 0) > ffLimit) throw new RangeError('FFmpeg · >512 MiB')
  if (typeof Worker === 'undefined' || typeof WebAssembly === 'undefined')
    throw new Error('Web Workers / WebAssembly')
  const { FFmpeg, FFFSType } = await import('@ffmpeg/ffmpeg')
  signal?.throwIfAborted()
  const worker = new FFmpeg()
  const abort = () => worker.terminate()
  signal?.addEventListener('abort', abort, { once: true })
  let timer = window.setTimeout(abort, 90000)
  const logs: string[] = []
  worker.on('log', ({ message }) => {
    if (message && !message.startsWith('Aborted()')) logs.push(message.slice(-220))
    if (logs.length > 5) logs.shift()
  })
  const fail = () => new Error(['FFmpeg', ...logs].join(' · '))
  async function probe(path: string, id: number): Promise<Probe> {
    const output = 'probe' + id + '.json'
    const result = await worker.ffprobe([
      '-v',
      'error',
      '-protocol_whitelist',
      'file',
      '-show_entries',
      'stream=codec_name,codec_type,width,height,duration,avg_frame_rate,sample_rate,channels:format=format_name,duration',
      '-of',
      'json',
      '-o',
      output,
      path,
    ])
    // The 0.12.10 Emscripten wrapper leaves ret at -1 on a regular ffprobe return.
    // Treat the file and nonempty JSON streams as authoritative.
    if (result !== 0 && result !== -1) throw fail()
    const data = JSON.parse(String(await worker.readFile(output, 'utf8'))) as Probe
    if (!data.streams?.length) throw fail()
    return data
  }
  try {
    await worker.load({
      coreURL: new URL('wasm/ffmpeg-core.js', document.baseURI).href,
      wasmURL: new URL('wasm/ffmpeg-core.wasm', document.baseURI).href,
    })
    window.clearTimeout(timer)
    timer = window.setTimeout(abort, 30 * 60 * 1000)
    await worker.createDir('/input')
    const blobs = sources.map((data, i) => ({ name: 'media' + i, data }))
    const mounted = await worker.mount(FFFSType.WORKERFS, { blobs }, '/input')
    if (!mounted) {
      for (const [i, b] of sources.entries())
        await worker.writeFile(input(i), new Uint8Array(await b.arrayBuffer()))
    }
    const infos: Probe[] = []
    for (let i = 0; i < sources.length; i++) infos.push(await probe(input(i), i))
    for (const source of infos) {
      const v = video(source)
      if (
        v &&
        (Number(v.width) * Number(v.height) > 9_000_000 || Number(v.width) > 8192 || Number(v.height) > 8192)
      )
        throw new RangeError('FFmpeg · >9 Mpx')
    }
    const steps = commands(options, infos)
    for (const [i, command] of steps.entries()) {
      signal?.throwIfAborted()
      logs.length = 0
      if (i === steps.length - 1 && onTime)
        worker.on('progress', ({ time }) => {
          if (Number.isFinite(time) && time >= 0) onTime(time / 1000000)
        })
      const result = await worker.exec(['-v', 'error', '-xerror', ...command])
      if (result !== 0) throw fail()
    }
    const output = 'result.' + format
    const info = await probe(output, 2)
    const a = audio(info),
      v = video(info)
    const onlyAudio = op === 'audio' || op === 'extract'
    const expectAudio =
      onlyAudio ||
      op === 'combine' ||
      op === 'mux' ||
      (!!(audio(infos[0]) || (op === 'concat' && audio(infos[1]))) &&
        !['mute', 'proxy', 'gif', 'thumb', 'frame'].includes(op))
    if ((!onlyAudio && !v?.width) || expectAudio !== !!a) throw new Error('FFmpeg · streams')
    const expectedVideo: Partial<Record<Format, string>> = {
      mp4: 'h264',
      webm: 'vp8',
      png: 'png',
      jpg: 'mjpeg',
      gif: 'gif',
    }
    const expectedSound: Partial<Record<Format, string>> = {
      mp4: 'aac',
      webm: 'vorbis',
      wav: 'pcm_s16le',
      ogg: 'vorbis',
      mp3: 'mp3',
      flac: 'flac',
    }
    if (v?.codec_name !== expectedVideo[format] || (a && a.codec_name !== expectedSound[format]))
      throw new Error('FFmpeg · codec')
    if (
      v &&
      ['resize', 'aspect', 'concat'].includes(op) &&
      (v.width !== (options.width ?? 1280) || v.height !== (options.height ?? 720))
    )
      throw new Error('FFmpeg · px')
    const raw = await worker.readFile(output)
    if (typeof raw === 'string' || raw.byteLength === 0) throw fail()
    return { blob: new Blob([raw.buffer as ArrayBuffer], { type: mime[format] }), info }
  } catch (err) {
    signal?.throwIfAborted()
    throw err instanceof Error ? err : new Error(String(err))
  } finally {
    window.clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
    worker.terminate()
  }
}

export async function transcode(
  inputBlob: Blob,
  format: 'mp4' | 'mp3' | 'gif' | 'webm',
  options: Options = {},
) {
  return (
    await runTool([inputBlob], {
      ...options,
      op: format === 'mp3' ? 'audio' : format === 'gif' ? 'gif' : 'convert',
      format,
    })
  ).blob
}
export async function joinMP4(video: Blob, audio: Blob, audioKbps: number, signal?: AbortSignal) {
  return (await runTool([video, audio], { op: 'mux', format: 'mp4', audioKbps, signal })).blob
}
