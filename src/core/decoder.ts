import {
  MP4,
  QTFF,
  MATROSKA,
  WEBM,
  MPEG_TS,
  BlobSource,
  CanvasSink,
  Input,
  type WrappedCanvas,
} from 'mediabunny'
import { end, type Files, type Project, type Sequence } from './model'

/** Maintain two adjacent presentation samples. Seeking outside a short forward
 * window starts at a new GOP. Timestamps are media PTS, including VFR. */
class Reader {
  private input: Input
  private sink?: CanvasSink
  private origin = 0
  private cursor?: AsyncGenerator<WrappedCanvas, void, unknown>
  private current?: WrappedCanvas
  private next?: WrappedCanvas
  private exhausted = false
  constructor(blob: Blob) {
    this.input = new Input({ source: new BlobSource(blob), formats: [MP4, QTFF, MATROSKA, WEBM, MPEG_TS] })
  }
  async get(at: number, signal?: AbortSignal) {
    if (!this.sink) {
      const track = await this.input.getPrimaryVideoTrack()
      if (!track || !(await track.canDecode()))
        throw Error('Decoder unavailable · Códec de video no disponible')
      this.origin = await track.getFirstTimestamp()
      this.sink = new CanvasSink(track, { alpha: true, poolSize: 4 })
    }
    // WebM commonly rounds PTS to 1 ms. At 30 fps the second step is
    // 66.667 ms, yet the corresponding frame may start at 67 ms.
    // Include half a tick plus 1 µs of floating-point tolerance.
    const time = this.origin + at + 0.000501
    if (!this.current || time < this.current.timestamp - 0.00001 || time - this.current.timestamp > 1) {
      await this.cursor?.return()
      this.cursor = this.sink.canvases(time)
      this.current = undefined
      this.next = undefined
      this.exhausted = false
    }
    while (!this.exhausted) {
      signal?.throwIfAborted()
      if (!this.next) {
        const frame = await this.cursor!.next()
        if (frame.done) {
          this.exhausted = true
          break
        }
        this.next = frame.value
      }
      if (this.current && this.next.timestamp > time) break
      this.current = this.next
      this.next = undefined
    }
    if (!this.current) throw Error('Frame unavailable · Fotograma no disponible')
    return this.current.canvas
  }
  close() {
    void this.cursor?.return().catch(() => {})
    this.input.dispose()
  }
}

export class Decoder {
  private images = new Map<string, ImageBitmap>()
  private readers = new Map<string, Reader>()
  private closed = false
  constructor(
    private p: Project,
    private files: Files,
    private proxy = false,
  ) {}
  async sources(s: Sequence, frame: number, signal?: AbortSignal) {
    const sources = new Map<string, CanvasImageSource>()
    const used = new Set<string>()
    if (this.closed) throw new DOMException('Disposed', 'AbortError')
    for (const t of s.tracks) {
      if (t.hidden) continue
      for (const c of t.clips) {
        if (!c.assetId || c.start > frame || end(c) <= frame || !['image', 'video'].includes(c.kind)) continue
        signal?.throwIfAborted()
        const id = c.assetId
        const blob =
          (this.proxy &&
            this.p.assets.find((a) => a.id === id)?.proxy &&
            c.kind === 'video' &&
            this.files.get(id + ':proxy')) ||
          this.files.get(id)
        if (!blob)
          throw Error(
            'Relink · Volver a vincular: ' + (this.p.assets.find((a) => a.id === id)?.name || c.name),
          )
        if (c.kind === 'image') {
          if (!this.images.has(id)) {
            const img = await createImageBitmap(blob)
            if (this.closed) {
              img.close()
              throw new DOMException('Disposed', 'AbortError')
            }
            this.images.set(id, img)
          }
          sources.set(c.id, this.images.get(id)!)
          used.add(id)
        } else {
          const key = c.id + '/' + id
          used.add(key)
          const reader = this.readers.get(key) ?? new Reader(blob)
          this.readers.set(key, reader)
          sources.set(c.id, await reader.get((c.offset + (frame - c.start) * c.speed) / s.fps, signal))
        }
      }
    }
    for (const [id, r] of this.readers)
      if (!used.has(id)) {
        r.close()
        this.readers.delete(id)
      }
    for (const [id, img] of this.images)
      if (!used.has(id)) {
        img.close()
        this.images.delete(id)
      }
    return sources
  }
  close() {
    this.closed = true
    this.readers.forEach((r) => r.close())
    this.images.forEach((img) => img.close())
    this.images.clear()
    this.readers.clear()
  }
}
