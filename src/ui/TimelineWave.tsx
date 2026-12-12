import { useEffect, useRef, memo } from 'react'
import type { Clip, Asset } from '../core/model'
// Sample the visible interval only. One CSS pixel can aggregate many peak bins.
export const Wave = memo(function Wave({
  c,
  asset,
  fps,
  px,
  left,
  right,
}: {
  c: Clip
  asset: Asset
  fps: number
  px: number
  left: number
  right: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const start = Math.max(0, Math.floor(left - c.start * px)),
    stop = Math.min(Math.ceil(c.duration * px), Math.ceil(right - c.start * px))
  const width = Math.max(1, Math.min(4096, stop - start))
  const { offset, speed } = c
  const { wave, duration } = asset
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx || !wave?.length || duration <= 0 || stop <= start) return
    ctx.clearRect(0, 0, width, 48)
    const sample = (x: number) =>
      ((offset + (speed * (start + (x * (stop - start)) / width)) / px) * wave.length) / (duration * fps)
    ctx.fillStyle = '#fff'
    for (let x = 0; x < width; x++) {
      let peak = 0
      const first = Math.floor(sample(x)),
        last = Math.min(wave.length, Math.ceil(sample(x + 1)))
      for (let j = first; j < last; j++) peak = Math.max(peak, wave[j] ?? 0)
      const height = Math.max(1, Math.round(peak * 47))
      ctx.fillRect(x, Math.floor((48 - height) / 2), 1, height)
    }
  }, [wave, start, stop, px, width, fps, duration, offset, speed])
  return (
    <canvas ref={ref} width={width} height={48} style={{ left: start, width: Math.max(0, stop - start) }} />
  )
})
