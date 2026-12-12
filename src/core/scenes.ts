import { BlobSource, CanvasSink, Input, MATROSKA, MP4, MPEG_TS, QTFF, WEBM } from 'mediabunny'
import type { Clip } from './model'

export const sceneFrameLimit = 18000
export const sceneMarkerLimit = 500
export type SceneHit = { frame: number; difference: number }
export type ScanRange = Pick<Clip, 'duration' | 'start' | 'offset' | 'speed'>

/** Normalized RGB mean absolute difference over equally sized RGBA thumbnails. */
export function sceneDifference(left: Uint8ClampedArray, right: Uint8ClampedArray) {
  if (!left.length || left.length !== right.length || left.length % 4) throw new RangeError('RGBA size')
  let sum = 0
  for (let i = 0; i < left.length; i += 4) {
    sum +=
      Math.abs(left[i] - right[i]) +
      Math.abs(left[i + 1] - right[i + 1]) +
      Math.abs(left[i + 2] - right[i + 2])
  }
  return sum / ((left.length / 4) * 3 * 255)
}

/** Match the same half-millisecond tolerance as the program decoder. */
export function* sceneTimes(range: ScanRange, fps: number, origin: number) {
  for (let i = 0; i < range.duration; i++) yield origin + (range.offset + i * range.speed) / fps + 0.000501
}

export async function detectScenes(
  source: Blob,
  range: ScanRange,
  fps: number,
  threshold: number,
  signal: AbortSignal,
  onSample?: (count: number) => void,
): Promise<SceneHit[]> {
  signal.throwIfAborted()
  if (
    !Number.isSafeInteger(range.duration) ||
    range.duration < 2 ||
    range.duration > sceneFrameLimit ||
    !(fps > 0) ||
    !(range.speed > 0) ||
    !(threshold > 0 && threshold <= 1)
  ) {
    throw new RangeError('Invalid scene scan range')
  }
  const input = new Input({ source: new BlobSource(source), formats: [MP4, QTFF, MATROSKA, WEBM, MPEG_TS] })
  const close = () => input.dispose()
  signal.addEventListener('abort', close, { once: true })
  try {
    const track = await input.getPrimaryVideoTrack()
    if (!track || !(await track.canDecode())) throw Error('VideoDecoder')
    const origin = await track.getFirstTimestamp()
    const sink = new CanvasSink(track, { width: 64, height: 36, fit: 'fill', poolSize: 2 })
    const hits: SceneHit[] = []
    let previous: Uint8ClampedArray | undefined
    let count = 0,
      lastProgress = performance.now()
    const minGap = Math.max(1, Math.round(fps * 0.2))
    for await (const sample of sink.canvasesAtTimestamps(sceneTimes(range, fps, origin))) {
      signal.throwIfAborted()
      const context = sample?.canvas.getContext('2d')
      if (!context) throw Error('Missing frame')
      const pixels = context.getImageData(0, 0, 64, 36).data
      const frame = range.start + count
      if (previous && frame - (hits.at(-1)?.frame ?? -Infinity) >= minGap) {
        const difference = sceneDifference(previous, pixels)
        if (difference >= threshold) {
          if (hits.length === sceneMarkerLimit) throw new RangeError('Scene density limit')
          hits.push({ frame, difference })
        }
      }
      previous = pixels
      count++
      if (count === 1 || performance.now() - lastProgress >= 85 || count === range.duration) {
        onSample?.(count)
        await new Promise<void>((done) => setTimeout(done, 0))
        signal.throwIfAborted()
        lastProgress = performance.now()
      }
    }
    signal.throwIfAborted()
    if (count !== range.duration) throw Error('Incomplete scan')
    return hits
  } catch (error) {
    signal.throwIfAborted()
    throw error
  } finally {
    signal.removeEventListener('abort', close)
    input.dispose()
  }
}
