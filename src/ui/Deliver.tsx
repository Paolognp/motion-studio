import { useEffect, useRef, useState } from 'react'
import {
  CheckCircle2,
  CircleAlert,
  Download,
  Film,
  Layers,
  Play,
  Plus,
  RefreshCcw,
  Square,
  Trash2,
  X,
  BookmarkPlus,
  BookmarkMinus,
} from 'lucide-react'
import type { EditorProps } from '../app/types'
import { lengthOf, tc, uid, type Files, type Project, type Sequence } from '../core/model'
import {
  defaultSettings,
  exportError,
  frameCount,
  probe,
  render,
  soundOnly,
  type ExportResult,
  type ExportSettings,
  type Format,
  type RenderProgress,
  type Stage,
} from '../core/export'
import { z } from 'zod'
import './deliver.css'

const presetKey = 'motion.delivery.v1'
const privatePresets = z
  .array(
    z.tuple([
      z.string().min(1).max(48),
      z.object({
        format: z.enum(['webm', 'mp4', 'wav', 'mp3', 'gif']),
        codec: z.enum(['vp8', 'vp9']),
        width: z.number().int(),
        height: z.number().int(),
        fps: z.number().int(),
        videoKbps: z.number().int(),
        audioKbps: z.number().int(),
        sampleRate: z.number().int(),
        channels: z.union([z.literal(1), z.literal(2)]),
        audio: z.boolean(),
      }),
    ]),
  )
  .max(20)
type SavedPresets = z.infer<typeof privatePresets>
function loadPresets(): SavedPresets {
  try {
    return privatePresets.parse(JSON.parse(localStorage.getItem(presetKey) ?? '[]'))
  } catch {
    return []
  }
}

type Status = Stage | 'pending' | 'completed' | 'failed' | 'cancelled'
type RenderJob = {
  id: string
  name: string
  project: Project
  sequence: Sequence
  files: Files
  settings: ExportSettings
  status: Status
  progress?: RenderProgress
  started?: number
  elapsed?: number
  error?: string
  result?: ExportResult
}
type Props = EditorProps & { visible: boolean; close: () => void }
type T = Props['t']
const labels = (t: T): Record<Status, string> => ({
  pending: t('Pendiente', 'Pending'),
  preparing: t('Preparando', 'Preparing'),
  mixing: t('Mezclando audio', 'Mixing audio'),
  rendering: t('Renderizando', 'Rendering'),
  encoding: t('Codificando', 'Encoding'),
  multiplexing: t('Multiplexando', 'Multiplexing'),
  validating: t('Verificando', 'Verifying'),
  completed: t('Completado', 'Completed'),
  cancelled: t('Cancelado', 'Cancelled'),
  failed: t('Error', 'Failed'),
})
const presets = (s: Sequence, t: T): [string, Partial<ExportSettings>][] => [
  [t('Igual que la secuencia', 'Match sequence'), defaultSettings(s)],
  [
    'YouTube · 1080p',
    { format: 'mp4', width: 1920, height: 1080, videoKbps: 10000, audioKbps: 192, fps: 30 },
  ],
  ['YouTube Shorts', { format: 'mp4', width: 1080, height: 1920, videoKbps: 8000, fps: 30 }],
  ['Instagram Reels', { format: 'mp4', width: 1080, height: 1920, videoKbps: 8500, fps: 30 }],
  ['TikTok', { format: 'mp4', width: 1080, height: 1920, videoKbps: 7000, fps: 30 }],
  [
    t('Horizontal 720p', 'Landscape 720p'),
    { format: 'webm', width: 1280, height: 720, videoKbps: 4000, fps: 30 },
  ],
  [
    t('Vertical 720p', 'Portrait 720p'),
    { format: 'webm', width: 720, height: 1280, videoKbps: 4000, fps: 30 },
  ],
  [
    t('Comprimido', 'Compressed'),
    { format: 'webm', width: 854, height: 480, videoKbps: 900, audioKbps: 96, fps: 24 },
  ],
  [t('Solo audio', 'Audio only'), { format: 'wav', audio: true }],
  ['GIF', { format: 'gif', width: 640, height: 360, fps: 12, videoKbps: 3200 }],
]
const formatNames: Record<Format, string> = {
  webm: 'WebM',
  mp4: 'MP4 · H.264',
  gif: 'GIF',
  wav: 'WAV · PCM 16',
  mp3: 'MP3',
}
const fmt = (secs: number) => Math.max(0, secs).toFixed(1) + ' s'
const saveResult = (j: RenderJob) => {
  if (!j.result) return
  const a = document.createElement('a')
  a.download = j.name + '.' + j.settings.format
  a.href = URL.createObjectURL(j.result.blob)
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}

function Job({
  job: j,
  t,
  remove,
  retry,
  cancel,
  run,
}: {
  job: RenderJob
  t: T
  remove: () => void
  retry: () => void
  cancel: () => void
  run: () => void
}) {
  const [now, tick] = useState(() => performance.now())
  const active = !!j.started && j.elapsed === undefined
  useEffect(() => {
    if (!active) return
    const timer = setInterval(() => tick(performance.now()), 500)
    return () => clearInterval(timer)
  }, [active])
  const elapsed = j.elapsed ?? (now - (j.started ?? now)) / 1000
  const status = labels(t)[j.status]
  const { frames = 0, total = 0 } = j.progress || {}
  const rate = elapsed > 0 ? frames / elapsed : 0
  const result = j.result
  const retryable = j.status === 'cancelled' || j.status === 'failed'
  return (
    <article className="dl-job" data-status={j.status}>
      <div className="row">
        <strong title={j.name}>{j.name + '.' + j.settings.format}</strong>
        {result && <CheckCircle2 size={16} color="var(--cyan)" />}
        {j.error && <CircleAlert size={16} />}
        {!active && (
          <button type="button" className="icon" title={t('Retirar', 'Remove')} onClick={remove}>
            <Trash2 size={14} />
          </button>
        )}
      </div>
      <div className="dl-small">
        {status}
        {j.started ? ' · ' + fmt(elapsed) : ''}
      </div>
      {active && (
        <>
          {j.status === 'rendering' && total > 0 ? (
            <>
              <progress max={total} value={frames} aria-label={status} />
              <div className="dl-small">
                {frames} / {total} · {Math.floor((100 * frames) / total)}%
                {frames >= 5 && rate > 0
                  ? ' · ' + rate.toFixed(1) + ' fps · ≈ ' + fmt((total - frames) / rate)
                  : ''}
              </div>
            </>
          ) : (
            <progress aria-label={status} />
          )}
          <button type="button" onClick={cancel}>
            <Square size={12} /> {t('Cancelar', 'Cancel')}
          </button>
        </>
      )}
      {j.status === 'pending' && (
        <div className="row">
          <button type="button" onClick={run}>
            <Play size={14} />
            {t('Iniciar cola', 'Start queue')}
          </button>
          <button type="button" onClick={cancel}>
            {t('Cancelar', 'Cancel')}
          </button>
        </div>
      )}
      {result && (
        <>
          <div className="dl-details">
            {[result.videoCodec, result.audioCodec].filter(Boolean).join(' + ').toUpperCase()} ·{' '}
            {(result.blob.size / 1048576).toFixed(2)} MiB · {fmt(result.duration)}
            {!!frames && (
              <div>
                {result.width} × {result.height} · {frames} {t('fotogramas', 'frames')}
              </div>
            )}
            {result.peak >= 1 && (
              <div className="dl-danger">
                {t('Pico ≥ 0 dBFS. Revisa la mezcla.', 'Peak ≥ 0 dBFS. Check your mix.')}
              </div>
            )}
            {!result.decoded && (
              <div>
                {t(
                  'Pistas verificadas. Decodificación local no disponible.',
                  'Tracks verified. Local decoding unavailable.',
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            className="primary"
            data-testid="deliver-download"
            onClick={() => saveResult(j)}
          >
            <Download size={14} /> {t('Descargar', 'Download')}
          </button>
        </>
      )}
      {j.error && (
        <div className="dl-danger" role="alert">
          {j.error}
        </div>
      )}
      {retryable && (
        <button type="button" onClick={retry}>
          <RefreshCcw size={14} /> {t('Reintentar', 'Retry')}
        </button>
      )}
    </article>
  )
}

export function Deliver({ p, s, files, t, lang, close, visible, pause, notify }: Props) {
  const [o, set] = useState(() => defaultSettings(s))
  const [name, setName] = useState(p.name)
  const [preset, setPreset] = useState('0')
  const [saved, setSaved] = useState(loadPresets)
  const [notice, info] = useState({ ok: false, text: '' })
  const [jobs, setJobs] = useState<RenderJob[]>([])
  const [running, start] = useState(false)
  const controller = useRef<AbortController | null>(null)
  const length = lengthOf(s)
  const previous = useRef({ id: s.id, length })
  useEffect(() => {
    const old = previous.current
    if (old.id !== s.id) {
      set(defaultSettings(s))
      setName(p.name)
      setPreset('0')
    } else if (old.length !== length)
      set((v) => ({
        ...v,
        to: v.to === old.length || v.to > length ? length : v.to,
        from: v.from >= length ? 0 : v.from,
      }))
    previous.current = { id: s.id, length }
  }, [s, p.name, length])
  useEffect(() => {
    if (!visible) return
    let obsolete = false
    info({ ok: false, text: t('Comprobando codificadores…', 'Checking encoders…') })
    probe(p, s, files, o)
      .then((plan) => {
        if (!obsolete) info({ ok: true, text: plan.method })
      })
      .catch((e) => {
        if (!obsolete) info({ ok: false, text: exportError(e, lang) })
      })
    return () => {
      obsolete = true
    }
  }, [visible, p, s, o, lang, files])
  useEffect(() => () => controller.current?.abort(), [])
  const update = (id: string, patch: Partial<RenderJob>) =>
    setJobs((list) => list.map((j) => (j.id === id ? { ...j, ...patch } : j)))
  useEffect(() => {
    if (!running || controller.current) return
    const j = jobs.find((entry) => entry.status === 'pending')
    if (!j) {
      start(false)
      return
    }
    const active = new AbortController()
    controller.current = active
    const started = performance.now()
    update(j.id, { started, status: 'preparing', error: undefined, elapsed: undefined, progress: undefined })
    const elapsed = () => (performance.now() - started) / 1000
    render(j.project, j.sequence, j.files, j.settings, active.signal, (progress) =>
      update(j.id, { status: progress.stage, progress }),
    )
      .then((result) => {
        controller.current = null
        update(j.id, { status: 'completed', result, elapsed: elapsed() })
      })
      .catch((e) => {
        controller.current = null
        const cancelled = active.signal.aborted
        update(j.id, {
          status: cancelled ? 'cancelled' : 'failed',
          elapsed: elapsed(),
          error: cancelled ? undefined : exportError(e, lang),
        })
      })
  }, [jobs, running, lang])
  const patch = (opts: Partial<ExportSettings>) => {
    setPreset('')
    set((v) => ({ ...v, ...opts, ...(opts.format === 'webm' ? { sampleRate: 48000 } : {}) }))
  }
  const queue = (immediate: boolean) => {
    pause()
    const safeName = (name.trim() || p.name || 'Motion Studio').replace(/[\\/:*?"<>|]/g, '-').slice(0, 150)
    const j: RenderJob = {
      id: uid(),
      name: safeName,
      project: structuredClone(p),
      sequence: structuredClone(s),
      files: new Map(files),
      settings: { ...o },
      status: 'pending',
    }
    setJobs((list) => [...list, j])
    if (immediate) start(true)
  }
  const video = !soundOnly(o.format),
    audio = o.format !== 'gif' && (!video || o.audio)
  const standard = presets(s, t)
  const options = [...standard, ...saved]
  const custom = +preset - standard.length
  function persist(list: SavedPresets, selected: string) {
    try {
      localStorage.setItem(presetKey, JSON.stringify(list))
      setSaved(list)
      setPreset(selected)
    } catch {
      notify(t('No se guardó el preajuste.', 'Preset could not be saved.'))
    }
  }
  function createPreset() {
    if (saved.length >= 20) {
      notify(t('Elimina un preajuste para guardar otro.', 'Remove a preset to save another.'))
      return
    }
    const label = prompt(t('Guardar preajuste como', 'Save preset as'))?.trim().slice(0, 48)
    if (!label) return
    if (options.some(([key]) => key === label)) {
      notify(t('Este nombre ya existe.', 'Name already in use.'))
      return
    }
    const list = privatePresets.parse([...saved, [label, o]])
    persist(list, String(options.length))
  }
  const wide = o.width >= o.height
  const sizes = [
    [640, 360],
    [854, 480],
    [1280, 720],
    [1920, 1080],
    [2560, 1440],
    [3840, 2160],
  ].map(([w, h]) => (wide ? [w, h] : [h, w]))
  const size = sizes.findIndex(([w, h]) => w === o.width && h === o.height)
  if (!visible) return null
  return (
    <section className="deliver" aria-label={t('Centro de exportación', 'Export center')}>
      <header className="row">
        <Film size={19} />
        <h2>{t('Exportar secuencia', 'Export sequence')}</h2>
        <span>
          {s.name} · {s.width}×{s.height} · {s.fps} fps
        </span>
        <button type="button" className="icon" title={t('Cerrar', 'Close')} onClick={close}>
          <X size={18} />
        </button>
      </header>
      <div className="dl-columns">
        <div className="dl-settings">
          <div className="dl-form">
            <label>
              {t('Nombre del archivo', 'File name')}
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={150} />
            </label>
            <div className="dl-presets">
              <label>
                {t('Preajuste', 'Preset')}
                <select
                  value={preset}
                  onChange={(e) => {
                    setPreset(e.target.value)
                    set({
                      ...defaultSettings(s),
                      ...options[Number(e.target.value)][1],
                      from: o.from,
                      to: o.to,
                    })
                  }}
                >
                  <option disabled value="">
                    {t('Personalizado', 'Custom')}
                  </option>
                  {options.map(([key], i) => (
                    <option key={key} value={i}>
                      {key}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="icon"
                title={t('Guardar preajuste', 'Save preset')}
                disabled={!notice.ok}
                onClick={createPreset}
              >
                <BookmarkPlus size={16} />
              </button>
              {custom >= 0 && (
                <button
                  type="button"
                  className="icon"
                  title={t('Eliminar preajuste', 'Delete preset')}
                  onClick={() =>
                    persist(
                      saved.filter((_, i) => i !== custom),
                      '',
                    )
                  }
                >
                  <BookmarkMinus size={16} />
                </button>
              )}
            </div>
            <label>
              {t('Formato', 'Format')}
              <select
                data-testid="deliver-format"
                value={o.format}
                onChange={(e) => {
                  const f = e.target.value as Format
                  if (f === 'gif')
                    patch({ format: f, width: wide ? 640 : 360, height: wide ? 360 : 640, fps: 12 })
                  else patch({ format: f })
                }}
              >
                {Object.entries(formatNames).map(([f, v]) => (
                  <option value={f} key={f}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            {o.format === 'webm' ? (
              <label>
                {t('Códec de video', 'Video codec')}
                <select value={o.codec} onChange={(e) => patch({ codec: e.target.value as 'vp8' | 'vp9' })}>
                  <option value="vp8">VP8</option>
                  <option value="vp9">VP9</option>
                </select>
              </label>
            ) : (
              <div />
            )}
            {video && (
              <>
                <label>
                  {t('Resolución', 'Resolution')}
                  <select
                    value={size}
                    onChange={(e) => {
                      const [width, height] = sizes[+e.target.value]
                      patch({ width, height })
                    }}
                  >
                    <option disabled value={-1}>
                      {t('Personalizada', 'Custom')}
                    </option>
                    {sizes.map(([w, h], i) => (
                      <option key={i} value={i}>
                        {w} × {h}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  FPS
                  <select value={o.fps} onChange={(e) => patch({ fps: +e.target.value })}>
                    {Array.from(new Set([12, 15, 24, 25, 30, 50, 60, o.fps]))
                      .sort((a, b) => a - b)
                      .map((n) => (
                        <option key={n}>{n}</option>
                      ))}
                  </select>
                </label>
                <label>
                  {t('Ancho', 'Width')} · px
                  <input
                    type="number"
                    min={16}
                    max={4096}
                    step={2}
                    value={o.width}
                    onChange={(e) => patch({ width: +e.target.value })}
                  />
                </label>
                <label>
                  {t('Alto', 'Height')} · px
                  <input
                    type="number"
                    min={16}
                    max={4096}
                    step={2}
                    value={o.height}
                    onChange={(e) => patch({ height: +e.target.value })}
                  />
                </label>
                <label>
                  Video · kb/s
                  <input
                    type="number"
                    min={100}
                    max={100000}
                    value={o.videoKbps}
                    onChange={(e) => patch({ videoKbps: +e.target.value })}
                  />
                </label>
                <label>
                  {t('Calidad', 'Quality')}
                  <select
                    value=""
                    onChange={(e) =>
                      patch({
                        videoKbps: Math.max(
                          500,
                          Math.min(
                            100000,
                            Math.round((+e.target.value * o.width * o.height * o.fps) / 100000) * 100,
                          ),
                        ),
                      })
                    }
                  >
                    <option value="" disabled>
                      {t('Ajustar bitrate', 'Set bitrate')}
                    </option>
                    <option value=".055">{t('Baja', 'Low')}</option>
                    <option value=".105">{t('Media', 'Medium')}</option>
                    <option value=".2">{t('Alta', 'High')}</option>
                  </select>
                </label>
                {Math.abs(o.width / o.height - s.width / s.height) > 0.01 && (
                  <div className="dl-wide dl-small">
                    {t(
                      'Se conservará la proporción con bandas de relleno.',
                      'Aspect ratio will be preserved with padding.',
                    )}
                  </div>
                )}
                {o.width * o.height > 2560 * 1440 && (
                  <div className="dl-wide dl-small">
                    {t(
                      'La alta resolución requiere más memoria y puede fallar en este dispositivo.',
                      'High resolution requires more memory and may fail on this device.',
                    )}
                  </div>
                )}
                {o.format === 'gif' ? (
                  <div className="dl-wide dl-small">
                    {t(
                      'GIF sin audio. El bitrate ajusta el archivo intermedio.',
                      'Silent GIF. The bitrate applies to the intermediate file.',
                    )}
                  </div>
                ) : (
                  <label className="dl-check dl-wide">
                    <input
                      type="checkbox"
                      checked={o.audio}
                      onChange={(e) => patch({ audio: e.target.checked })}
                    />
                    {t('Incluir mezcla si hay audio', 'Include mix when audio is present')}
                  </label>
                )}
              </>
            )}
            {audio && (
              <>
                <label>
                  {t('Muestreo', 'Sample rate')}
                  <select
                    value={o.sampleRate}
                    disabled={o.format === 'webm'}
                    onChange={(e) => patch({ sampleRate: +e.target.value })}
                  >
                    <option value={48000}>48 kHz</option>
                    <option value={44100}>44.1 kHz</option>
                  </select>
                </label>
                <label>
                  {t('Canales', 'Channels')}
                  <select value={o.channels} onChange={(e) => patch({ channels: +e.target.value as 1 | 2 })}>
                    <option value={2}>{t('Estéreo', 'Stereo')}</option>
                    <option value={1}>Mono</option>
                  </select>
                </label>
                {o.format !== 'wav' && (
                  <label className="dl-wide">
                    Audio · kb/s
                    <select value={o.audioKbps} onChange={(e) => patch({ audioKbps: +e.target.value })}>
                      {[64, 96, 128, 160, 192, 256, 320].map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            )}
            <label>
              {t('Primer fotograma', 'Start frame')}
              <input
                type="number"
                value={o.from}
                min={0}
                max={length - 1}
                onChange={(e) => patch({ from: +e.target.value })}
              />
            </label>
            <label>
              {t('Fin exclusivo', 'End frame (exclusive)')}
              <input
                type="number"
                value={o.to}
                min={1}
                max={length}
                onChange={(e) => patch({ to: +e.target.value })}
              />
            </label>
            <div className="dl-wide row">
              <button type="button" onClick={() => patch({ from: 0, to: length })}>
                {t('Toda la secuencia', 'Full sequence')}
              </button>
              <code>{tc(Math.max(0, o.to - o.from), s.fps)}</code>
              {video && ' · ' + Math.max(0, frameCount(s, o)) + ' f'}
            </div>
          </div>
          <div className="dl-footer">
            <div className={'dl-wide ' + (notice.ok ? 'dl-small' : 'dl-danger')} role="status">
              {notice.text}
            </div>
            <div className="dl-wide row dl-actions">
              <button type="button" disabled={!notice.ok} onClick={() => queue(false)}>
                <Plus size={14} />
                {t('Añadir a cola', 'Add to queue')}
              </button>
              <button
                type="button"
                className="primary"
                data-testid="deliver-start"
                disabled={!notice.ok}
                onClick={() => queue(true)}
              >
                <Play size={14} />
                {t('Exportar ahora', 'Export now')}
              </button>
            </div>
          </div>
        </div>
        <aside className="dl-queue">
          <div className="row">
            <Layers size={15} />
            <strong>{t('Cola de exportación', 'Export queue')}</strong>
            <code>{jobs.length}</code>
          </div>
          {!jobs.length && (
            <p>
              {t(
                'La cola conserva una copia de cada edición. Descarga los archivos antes de salir del proyecto.',
                'Each job captures the current edit. Download files before leaving the project.',
              )}
            </p>
          )}
          {jobs.map((j) => (
            <Job
              key={j.id}
              job={j}
              t={t}
              run={() => start(true)}
              remove={() => setJobs((list) => list.filter((item) => item.id !== j.id))}
              cancel={() => {
                if (j.status === 'pending') update(j.id, { status: 'cancelled' })
                else controller.current?.abort()
              }}
              retry={() => {
                update(j.id, { status: 'pending', error: undefined, started: undefined, elapsed: undefined })
                start(true)
              }}
            />
          ))}
        </aside>
      </div>
    </section>
  )
}
