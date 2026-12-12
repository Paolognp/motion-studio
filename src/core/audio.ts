import {
  clamp,
  end,
  lengthOf,
  type AudioSettings,
  type Clip,
  type Files,
  type Sequence,
  type Track,
  type Transition,
} from './model'
import { clearPCM, loadPCM, pcmSize } from './import'
import { ease, valueAt } from './keys'

const MiB = 1024 * 1024
let realtime: AudioContext | undefined
const message = (es: string, en: string) =>
  typeof document !== 'undefined' && document.documentElement.lang === 'en' ? en : es
export function clearAudio() {
  clearPCM()
  if (realtime && realtime.state !== 'closed') void realtime.close()
  realtime = undefined
}

export function activeAudio(s: Sequence, from: number, to: number) {
  const solo = s.tracks.some((track) => track.solo)
  if (s.master.mute) return []
  return s.tracks
    .filter((track) => !track.audio.mute && (!solo || track.solo))
    .map((track) => ({
      track,
      clips: track.clips.filter(
        (c) =>
          (c.kind === 'audio' || c.kind === 'video') &&
          !c.audio.mute &&
          c.speed > 0 &&
          c.start < to &&
          end(c) > from,
      ),
    }))
    .filter(({ clips }) => clips.length > 0)
}

async function inputs(s: Sequence, files: Files, from: number, to: number, signal?: AbortSignal) {
  const tracks = activeAudio(s, from, to)
  const sources = new Map<string, AudioBuffer | null>()
  let bytes = 0
  for (const { clips } of tracks) {
    for (const clip of clips) {
      signal?.throwIfAborted()
      const id = clip.assetId
      const file = id && files.get(id)
      if (!id || !file) throw new Error(message('Falta el medio de ', 'Missing source for ') + clip.name)
      if (!sources.has(id)) {
        const pcm = await loadPCM(file, signal)
        bytes += pcmSize(pcm)
        if (bytes > 320 * MiB)
          throw new Error(
            message(
              'La mezcla supera 320 MiB de audio decodificado. Recorta los archivos de origen.',
              'Mix exceeds 320 MiB of decoded audio. Trim the source files.',
            ),
          )
        sources.set(id, pcm)
      }
      if (clip.kind === 'audio' && !sources.get(id))
        throw new Error(message('El archivo no contiene audio. ', 'File contains no audio. ') + clip.name)
    }
  }
  return { tracks, sources }
}

export function fadeAt(a: AudioSettings, at: number, duration: number) {
  return Math.min(
    1,
    a.fadeIn > 0 ? Math.max(0, at / a.fadeIn) : 1,
    a.fadeOut > 0 ? Math.max(0, (duration - at) / a.fadeOut) : 1,
  )
}

function envelopes(
  param: AudioParam,
  clip: Clip,
  property: 'volume' | 'pan',
  start: number,
  stop: number,
  when: number,
  fps: number,
) {
  const keys = clip.keys.filter((k) => k.property === property).sort((a, b) => a.frame - b.frame)
  if (!keys.length) return
  const sample = (frame: number) =>
    clamp(valueAt(clip, property, frame), property === 'pan' ? -1 : 0, property === 'pan' ? 1 : 4)
  param.setValueAtTime(sample(start), when)
  let prev = start
  const points = [...keys.filter((k) => k.frame > start && k.frame < stop).map((k) => k.frame), stop]
  for (const frame of points) {
    const ease = keys.findLast((k) => k.frame <= prev)?.ease ?? 'hold'
    if (ease === 'hold') {
      param.setValueAtTime(sample(frame), when + (frame - start) / fps)
    } else {
      // Piecewise linear approximation only for nonlinear keyframe segments.
      const steps = ease === 'linear' ? 1 : Math.min(256, Math.ceil(frame - prev))
      for (let i = 1; i <= steps; i++) {
        const sampleFrame = prev + ((frame - prev) * i) / steps
        param.linearRampToValueAtTime(sample(sampleFrame), when + (sampleFrame - start) / fps)
      }
    }
    prev = frame
  }
}

function strip(context: BaseAudioContext, a: AudioSettings, clip?: Clip) {
  const input = context.createGain()
  input.gain.value = clamp(a.volume, 0, 4)
  const pan = context.createStereoPanner()
  pan.pan.value = clamp(a.pan, -1, 1)
  pan.channelCountMode = 'explicit'
  pan.channelCount = 2
  let tail: AudioNode = input.connect(pan)
  const filter = (type: BiquadFilterType, freq: number, gain = 0) => {
    const node = context.createBiquadFilter()
    node.type = type
    node.frequency.value = clamp(freq, 0, context.sampleRate * 0.49)
    node.gain.value = clamp(gain, -18, 18)
    node.Q.value = 0
    tail = tail.connect(node)
  }
  if (a.highpass > 0) filter('highpass', a.highpass)
  if (a.lowpass < 20000) filter('lowpass', a.lowpass)
  if (a.bass) filter('lowshelf', 200, a.bass)
  if (a.treble) filter('highshelf', 4000, a.treble)
  if (a.compress) {
    const compressor = context.createDynamicsCompressor()
    compressor.threshold.value = -20
    compressor.knee.value = 10
    compressor.ratio.value = 4
    compressor.attack.value = 0.005
    compressor.release.value = 0.16
    tail = tail.connect(compressor)
  }
  const envelope = context.createGain()
  const output = tail.connect(envelope)
  function schedule(start: number, stop: number, duration: number, when: number, fps: number) {
    if (clip) {
      envelopes(input.gain, clip, 'volume', start, stop, when, fps)
      envelopes(pan.pan, clip, 'pan', start, stop, when, fps)
    }
    if (a.fadeIn || a.fadeOut) {
      const meet = (duration * a.fadeIn) / (a.fadeIn + a.fadeOut)
      const points = [Math.min(a.fadeIn, meet), Math.max(duration - a.fadeOut, meet), stop]
      envelope.gain.setValueAtTime(fadeAt(a, start, duration), when)
      for (const frame of new Set(points)) {
        if (frame > start && frame <= stop)
          envelope.gain.linearRampToValueAtTime(fadeAt(a, frame, duration), when + (frame - start) / fps)
      }
    }
  }
  return { input, output, schedule }
}

/** Pair each incoming dissolve with the preceding clip only for a real overlap. */
export function crossEnvelopes(track: Track) {
  const sorted = [...track.clips].sort((a, b) => a.start - b.start)
  const fades = new Map<string, Transition>()
  sorted.forEach((c, index) => {
    const prev = sorted[index - 1]
    const t = c.transition
    if (prev && t?.type === 'cross' && t.frames > 0 && end(prev) === c.start + t.frames) fades.set(prev.id, t)
  })
  return fades
}
function crossGain(
  param: AudioParam,
  c: Clip,
  next: Transition | undefined,
  start: number,
  stop: number,
  when: number,
  fps: number,
) {
  const incoming = c.transition?.type === 'cross' ? c.transition : undefined
  if (!incoming && !next) return
  function gain(at: number) {
    const enter = incoming?.frames ? ease(incoming.ease, at / incoming.frames) : 1
    const exit = next?.frames ? 1 - ease(next.ease, (at - c.duration + next.frames) / next.frames) : 1
    return enter * exit
  }
  param.setValueAtTime(gain(start), when)
  for (const [offset, t] of [
    [0, incoming],
    [c.duration - (next?.frames ?? 0), next],
  ] as const) {
    if (!t?.frames) continue
    const first = Math.max(start, offset)
    const last = Math.min(stop, offset + t.frames)
    if (last <= first) continue
    if (first > start) param.setValueAtTime(gain(first), when + (first - start) / fps)
    if (t.ease === 'hold') param.setValueAtTime(gain(last), when + (last - start) / fps)
    else {
      const intervals = t.ease === 'linear' ? 1 : Math.min(256, Math.ceil(last - first))
      for (let i = 1; i <= intervals; i++) {
        const f = first + ((last - first) * i) / intervals
        param.linearRampToValueAtTime(gain(f), when + (f - start) / fps)
      }
    }
  }
}

type Prepared = Awaited<ReturnType<typeof inputs>>
function graph(
  ctx: BaseAudioContext,
  s: Sequence,
  prepared: Prepared,
  from: number,
  to: number,
  live: boolean,
  volume = 1,
) {
  const out = ctx.createGain()
  out.gain.value = volume
  out.connect(ctx.destination)
  const readers = new Map<string, () => number>()
  function meter(id: string, output: AudioNode) {
    if (!live) return
    const split = output.connect(ctx.createChannelSplitter(2))
    const channels = [0, 1].map((index) => {
      const node = ctx.createAnalyser()
      node.fftSize = 2048
      split.connect(node, index)
      const samples = new Float32Array(node.fftSize)
      return () => {
        node.getFloatTimeDomainData(samples)
        let peak = 0
        for (const v of samples) peak = Math.max(peak, Math.abs(v))
        return peak
      }
    })
    readers.set(id, () => Math.max(...channels.map((get) => get())))
  }
  const master = strip(ctx, s.master)
  let last: AudioNode = master.output
  if (s.master.limit) {
    // A single sample-domain hard ceiling, with no additional lookahead.
    meter('preLimit', last)
    const limiter = ctx.createWaveShaper()
    limiter.curve = Float32Array.from({ length: 2049 }, (_, i) => clamp(i / 1024 - 1, -0.98, 0.98))
    last = last.connect(limiter)
  }
  meter('master', last)
  last.connect(out)

  const { fps } = s
  const duration = lengthOf(s)
  const cues: Array<(at: number) => void> = [(at) => master.schedule(from, to, duration, at, fps)]
  const sources: AudioBufferSourceNode[] = []
  for (const { track, clips } of prepared.tracks) {
    const bus = strip(ctx, track.audio)
    const fades = crossEnvelopes(track)
    bus.output.connect(master.input)
    meter(track.id, bus.output)
    cues.push((at) => bus.schedule(from, to, duration, at, fps))
    for (const clip of clips) {
      const pcm = prepared.sources.get(clip.assetId!)
      if (!pcm) continue
      const inFrame = Math.max(from, clip.start)
      const outFrame = Math.min(to, end(clip))
      const local = inFrame - clip.start
      const sourceStart = (clip.offset + local * clip.speed) / fps
      if (sourceStart >= pcm.duration) continue
      const audio = strip(ctx, clip.audio, clip)
      const node = ctx.createBufferSource()
      node.buffer = pcm
      node.playbackRate.value = clip.speed
      node.connect(audio.input)
      const dissolve = ctx.createGain()
      audio.output.connect(dissolve)
      dissolve.connect(bus.input)
      sources.push(node)
      cues.push((at) => {
        const when = at + (inFrame - from) / fps
        audio.schedule(local, outFrame - clip.start, clip.duration, when, fps)
        crossGain(dissolve.gain, clip, fades.get(clip.id), local, outFrame - clip.start, when, fps)
        node.start(when, sourceStart)
        node.stop(at + (outFrame - from) / fps)
      })
    }
  }
  const start = live ? ctx.currentTime + 0.05 : 0
  const dispose = () => {
    for (const src of sources) {
      try {
        src.stop()
      } catch {
        /* not scheduled */
      }
      src.disconnect()
    }
    readers.clear()
    out.disconnect()
    last.disconnect()
  }
  try {
    for (const cue of cues) cue(start)
  } catch (error) {
    dispose()
    throw error
  }
  return {
    frame: () => from + Math.max(0, ctx.currentTime - start) * fps,
    meters: () => Object.fromEntries([...readers].map(([id, read]) => [id, read()])),
    volume: (v: number) => out.gain.setTargetAtTime(clamp(v, 0, 2), ctx.currentTime, 0.01),
    dispose,
  }
}

/** from and to describe a half-open interval in sequence frames. */
export async function mix(
  s: Sequence,
  files: Files,
  from: number,
  to: number,
  signal?: AbortSignal,
): Promise<AudioBuffer> {
  signal?.throwIfAborted()
  const samples = Math.round(((to - from) * s.sampleRate) / s.fps)
  if (!(from >= 0 && samples > 0 && samples * 8 <= 192 * MiB))
    throw new Error(
      message(
        'Rango de audio inválido o mezcla estéreo superior a 192 MiB. Acorta el rango.',
        'Invalid audio range or stereo output above 192 MiB. Shorten the range.',
      ),
    )
  const prepared = await inputs(s, files, from, to, signal)
  signal?.throwIfAborted()
  const ctx = new OfflineAudioContext(2, samples, s.sampleRate)
  const engine = graph(ctx, s, prepared, from, to, false)
  signal?.addEventListener('abort', engine.dispose, { once: true })
  try {
    const result = await ctx.startRendering()
    signal?.throwIfAborted()
    return result
  } finally {
    signal?.removeEventListener('abort', engine.dispose)
    engine.dispose()
  }
}

export async function playAudio(
  s: Sequence,
  files: Files,
  from: number,
  signal: AbortSignal,
  volume: number,
) {
  signal.throwIfAborted()
  const to = lengthOf(s)
  if (!realtime || realtime.state === 'closed') realtime = new AudioContext({ latencyHint: 'interactive' })
  const ctx = realtime
  if (ctx.state !== 'running') {
    let timer = 0
    try {
      await Promise.race([
        ctx.resume(),
        new Promise<never>((_, reject) => {
          timer = window.setTimeout(() => reject(new DOMException('AudioContext', 'TimeoutError')), 1400)
        }),
      ])
    } finally {
      clearTimeout(timer)
    }
  }
  signal.throwIfAborted()
  const prepared = await inputs(s, files, from, to, signal)
  signal.throwIfAborted()
  const engine = graph(ctx, s, prepared, from, to, true, volume)
  signal.addEventListener('abort', engine.dispose, { once: true })
  return {
    frame: engine.frame,
    meters: engine.meters,
    volume: (v: number) => {
      engine.volume(v)
    },
  }
}

export function toDb(peak: number) {
  return peak > 0 ? 20 * Math.log10(peak) : -Infinity
}

/** Absolute sample peak and sustained quiet sections in a clip's *trimmed* PCM.
 * Times are in sequence frames. This compares all input channels before gain. */
export function analyzeClip(pcm: AudioBuffer, clip: Clip, fps: number) {
  if (clip.speed <= 0)
    throw new Error(message('El clip no tiene velocidad positiva.', 'The clip has no positive speed.'))
  const channels = Array.from({ length: pcm.numberOfChannels }, (_, i) => pcm.getChannelData(i))
  const from = Math.round((clip.offset * pcm.sampleRate) / fps)
  const to = Math.min(
    pcm.length,
    Math.round(((clip.offset + clip.duration * clip.speed) * pcm.sampleRate) / fps),
  )
  const floor = 10 ** (-45 / 20)
  let peak = 0
  const quiet: Array<{ start: number; end: number }> = []
  const frame = (n: number) => clip.start + Math.round(((n - from) * fps) / (clip.speed * pcm.sampleRate))
  let first = -1
  function flush(stop: number) {
    if (first >= 0 && stop - first >= clip.speed * pcm.sampleRate * 0.5)
      quiet.push({ start: frame(first), end: frame(stop) })
    first = -1
  }
  for (let at = from; at < to; at++) {
    let max = 0
    for (const channel of channels) {
      const v = Math.abs(channel[at])
      if (Number.isFinite(v) && v > max) max = v
    }
    peak = Math.max(peak, max)
    if (max < floor) {
      if (first < 0) first = at
    } else flush(at)
  }
  flush(to)
  return { peak, quiet }
}
