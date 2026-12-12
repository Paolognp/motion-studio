import { useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  SkipBack,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  Square,
  Play,
  Pause,
  Volume2,
  Maximize,
  Grid3x3,
  Camera,
  Expand,
  Shrink,
} from 'lucide-react'
import { lengthOf, end, tc, clamp, trackOf, type Clip } from '../core/model'
import { draw } from '../core/composition'
import { Decoder } from '../core/decoder'
import { upsert, valueAt } from '../core/keys'
import { download } from '../core/format'
import type { EditorProps } from '../app/types'
type Props = EditorProps & {
  setCanvas: (v: HTMLCanvasElement | null) => void
  volume: number
  setVolume: (v: number) => void
  big: boolean
  expand: () => void
}
export function Monitor(u: Props) {
  const {
    s,
    files,
    p,
    canvas,
    setCanvas,
    t,
    clip,
    frame,
    seek,
    toggle,
    playing,
    volume,
    setVolume,
    big,
    expand,
  } = u
  const [quality, setQuality] = useState(() => {
      try {
        return localStorage.msquality || '2'
      } catch {
        return '2'
      }
    }),
    [guides, setGuides] = useState(false),
    [zoom, setZoom] = useState(1)
  const [error, setError] = useState('')
  const total = lengthOf(s),
    root = useRef<HTMLDivElement>(null),
    area = useRef<HTMLDivElement>(null)
  const [fit, setFit] = useState(0)
  const decoder = useRef<Decoder | null>(null)
  const task = useRef({ busy: false, pending: false }),
    latest = useRef(u)
  latest.current = u
  useEffect(() => {
    const ro = new ResizeObserver(([e]) =>
      setFit(Math.min(e.contentRect.width / s.width, e.contentRect.height / s.height)),
    )
    ro.observe(area.current!)
    return () => ro.disconnect()
  }, [s.width, s.height])
  useEffect(() => {
    const d = new Decoder(p, files, quality === 'proxy')
    decoder.current = d
    return () => {
      decoder.current = null
      d.close()
    }
  }, [p.id, files, quality, quality === 'proxy' ? p.assets.map((a) => a.proxy?.size).join(',') : ''])
  useEffect(() => {
    if (!canvas) return
    const state = task.current
    state.pending = true
    const update = async () => {
      if (state.busy) return
      state.busy = true
      while (state.pending && decoder.current) {
        state.pending = false
        const d = decoder.current,
          { s, frame: f, canvas: screen } = latest.current
        if (!screen) break
        try {
          const inputs = await d.sources(s, f)
          if (d === decoder.current) {
            draw(screen, s, f, inputs)
            setError('')
          }
        } catch (e) {
          if (d === decoder.current) {
            screen.getContext('2d')?.clearRect(0, 0, screen.width, screen.height)
            setError(String(e))
          }
        }
      }
      state.busy = false
    }
    void update()
  }, [s, frame, files, quality, canvas])
  const ratio = quality === 'proxy' ? 2 : Number(quality)
  const active =
    clip &&
    !playing &&
    clip.kind !== 'audio' &&
    clip.start <= frame &&
    frame < end(clip) &&
    !trackOf(s, clip.id)?.locked
  function drag(e: PointerEvent, mode: string) {
    if (!active || !clip || !canvas) return
    e.preventDefault()
    const x = e.clientX,
      y = e.clientY,
      box = canvas.getBoundingClientRect(),
      unit = box.width / s.width,
      local = frame - clip.start
    const read = (key: string) => valueAt(clip, key, local)
    const cx = box.left + box.width / 2 + read('x') * unit,
      cy = box.top + box.height / 2 + read('y') * unit
    const dist = Math.max(1, Math.hypot(x - cx, y - cy)),
      angle = Math.atan2(y - cy, x - cx)
    const move = (e: globalThis.PointerEvent) => {
      const patch: Partial<Clip> = {}
      const set = (key: 'x' | 'y' | 'scale' | 'rotation', value: number) => {
        if (clip.keys.some((k) => k.property === key))
          patch.keys = upsert({ ...clip, keys: patch.keys ?? clip.keys }, key, local, value)
        else patch[key] = value
      }
      if (mode === 'scale')
        set('scale', clamp((read('scale') * Math.hypot(e.clientX - cx, e.clientY - cy)) / dist, 0.01, 25))
      else if (mode === 'rotate')
        set(
          'rotation',
          read('rotation') + ((Math.atan2(e.clientY - cy, e.clientX - cx) - angle) * 180) / Math.PI,
        )
      else {
        set('x', Math.round(read('x') + (e.clientX - x) / unit))
        set('y', Math.round(read('y') + (e.clientY - y) / unit))
      }
      u.change(patch, t('Transformar', 'Transform'), 'monitor-' + clip.id)
    }
    window.addEventListener('pointermove', move)
    const done = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', done)
      window.removeEventListener('pointercancel', done)
    }
    window.addEventListener('pointerup', done)
    window.addEventListener('pointercancel', done)
  }
  const btn = (name: string, icon: React.ReactNode, fn: () => void, id?: string) => (
    <button data-testid={id} key={name} className="icon" title={name} aria-label={name} onClick={fn}>
      {icon}
    </button>
  )
  const manipulators = active && clip && (u.ws === 'composite' || u.ws === 'motion' || u.ws === 'edit')
  return (
    <div className="monitor" ref={root}>
      <div className="row monHead">
        <strong>{t('Programa', 'Program')}</strong>
        <small>
          {s.width}×{s.height} · {s.fps}
        </small>
        <i className="spacer" />
        <select
          title={t('Calidad', 'Quality')}
          value={quality}
          onChange={(e) => {
            setQuality(e.target.value)
            try {
              localStorage.msquality = e.target.value
            } catch {}
          }}
        >
          <option value="1">Full</option>
          <option value="2">½</option>
          <option value="4">¼</option>
          <option value="proxy">Proxy</option>
        </select>
        <select title="Zoom" value={zoom} onChange={(e) => setZoom(+e.target.value)}>
          <option value={1}>{t('Ajustar', 'Fit')}</option>
          <option value={0.5}>50%</option>
          <option value={1.5}>150%</option>
          <option value={2}>200%</option>
        </select>
        {btn(t('Guías', 'Guides'), <Grid3x3 />, () => setGuides(!guides))}
        {btn(t('Ampliar', 'Expand'), big ? <Shrink /> : <Expand />, expand)}
      </div>
      <div className="stage" ref={area}>
        <div className="stageSurface" style={{ width: s.width * fit * zoom, height: s.height * fit * zoom }}>
          <canvas
            ref={setCanvas}
            data-testid="program"
            width={Math.max(1, Math.round(s.width / ratio))}
            height={Math.max(1, Math.round(s.height / ratio))}
            onPointerDown={(e) => drag(e, 'move')}
            style={{ cursor: active ? 'move' : 'default' }}
          />
          {guides && (
            <div className="guides">
              <b />
              <b />
            </div>
          )}
          {manipulators && (
            <div
              className="manip"
              style={{
                left: (0.5 + valueAt(clip, 'x', frame - clip.start) / s.width) * 100 + '%',
                top: (0.5 + valueAt(clip, 'y', frame - clip.start) / s.height) * 100 + '%',
              }}
            >
              <span title={t('Escala', 'Scale')} onPointerDown={(e) => drag(e, 'scale')} />
              <i title={t('Rotación', 'Rotation')} onPointerDown={(e) => drag(e, 'rotate')} />
            </div>
          )}
        </div>
        {error && <div className="monError">{error}</div>}
      </div>
      <div className="transport row">
        <output className="mono">{tc(frame, s.fps)}</output>
        <small className="mono">{tc(total, s.fps)}</small>
        <i className="spacer" />
        {btn(t('Inicio', 'Home'), <SkipBack />, () => seek(0))}
        {btn('-1', <ChevronLeft />, () => seek(frame - 1))}
        {btn(
          t('Reproducir / Pausa', 'Play / Pause'),
          playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />,
          toggle,
          'play',
        )}
        {btn('+1', <ChevronRight />, () => seek(frame + 1))}
        {btn(t('Fin', 'End'), <SkipForward />, () => seek(Math.max(0, total - 1)))}
        {btn(t('Detener', 'Stop'), <Square />, () => seek(0))}
        <i className="spacer" />
        <label className="row monitorVolume">
          <Volume2 />
          <input
            aria-label={t('Volumen del monitor', 'Monitor volume')}
            type="range"
            min="0"
            max="1"
            step=".01"
            value={volume}
            onChange={(e) => setVolume(+e.target.value)}
          />
        </label>
        {btn(t('Capturar vista previa', 'Preview snapshot'), <Camera />, () =>
          canvas?.toBlob((b) => b && download(b, s.name + '-' + frame + '.png')),
        )}
        {btn(t('Pantalla completa', 'Fullscreen'), <Maximize />, () =>
          document.fullscreenElement
            ? void document.exitFullscreen()
            : void root.current?.requestFullscreen?.(),
        )}
      </div>
    </div>
  )
}
