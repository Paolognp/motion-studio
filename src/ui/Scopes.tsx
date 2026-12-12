import { useEffect, useRef, useState } from 'react'
import type { EditorProps } from '../app/types'
import { surface } from '../core/effects'

/** Measure a reduced copy of the actual composed monitor. */
export function Scopes({ canvas, t }: Pick<EditorProps, 'canvas' | 't'>) {
  const target = useRef<HTMLCanvasElement>(null)
  const [mode, setMode] = useState('histogram')
  useEffect(() => {
    if (!canvas || !target.current) return
    const plot = target.current.getContext('2d')
    if (!plot) return
    const src = surface(192, 108)
    function measure(input: HTMLCanvasElement, ctx: CanvasRenderingContext2D) {
      if (!input.width || !input.height) return
      src.drawImage(input, 0, 0, 192, 108)
      const data = src.getImageData(0, 0, 192, 108).data
      ctx.fillStyle = '#0b0d18'
      ctx.fillRect(0, 0, 384, 192)
      ctx.fillStyle = '#2d3040'
      for (let i = 1; i < 4; i++) {
        ctx.fillRect(i * 96, 0, 1, 192)
        ctx.fillRect(0, i * 48, 384, 1)
      }
      const channels = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)]
      const colors = ['#f9526c', '#44f1a6', '#5286f5']
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 0.18
      for (let i = 0; i < data.length; i += 4) {
        const x = (i / 4) % 192
        if (mode === 'histogram') {
          for (let j = 0; j < 3; j++) channels[j][data[i + j]]++
        } else if (mode === 'parade') {
          for (let j = 0; j < 3; j++) {
            ctx.fillStyle = colors[j]
            ctx.fillRect(
              Math.floor((x * 2) / 3) + j * 128,
              Math.round(((255 - data[i + j]) * 190) / 255),
              1,
              2,
            )
          }
        } else {
          const y = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
          ctx.fillStyle = '#54dcfd'
          if (mode === 'wave') ctx.fillRect(2 * x, Math.round(((255 - y) * 190) / 255), 2, 2)
          else ctx.fillRect(192 + (data[i + 2] - y) * 0.397, 96 - (data[i] - y) * 0.467, 2, 2)
        }
      }
      if (mode === 'histogram') {
        const max = Math.log1p(Math.max(...channels[0], ...channels[1], ...channels[2]))
        ctx.globalAlpha = 0.75
        channels.forEach((hist, j) => {
          ctx.fillStyle = colors[j]
          hist.forEach((value, x) => ctx.fillRect(1.5 * x, 192, 1.5, (-188 * Math.log1p(value)) / max))
        })
      }
      ctx.restore()
    }
    measure(canvas, plot)
    const interval = window.setInterval(() => measure(canvas, plot), 220)
    return () => clearInterval(interval)
  }, [mode, canvas])
  return (
    <div className="mi-scopes">
      <select value={mode} aria-label={t('Instrumento', 'Scope')} onChange={(e) => setMode(e.target.value)}>
        <option value="histogram">{t('Histograma RGB · log', 'RGB histogram · log')}</option>
        <option value="wave">{t('Forma de onda · Y′', 'Waveform · Y′')}</option>
        <option value="parade">RGB Parade</option>
        <option value="vector">{t('Vectorscopio · Cb/Cr', 'Vectorscope · Cb/Cr')}</option>
      </select>
      <canvas
        ref={target}
        width={384}
        height={192}
        aria-label={t('Análisis del monitor', 'Program monitor analysis')}
      />
    </div>
  )
}
