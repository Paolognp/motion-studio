import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  AudioLines,
  Camera,
  Check,
  Clapperboard,
  Combine,
  Crop,
  Download,
  FileAudio,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Maximize,
  Minimize,
  MonitorPlay,
  Play,
  Scissors,
  VolumeX,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { EditorProps } from '../app/types'
import { runTool, type Format, type Operation, type ToolOptions } from '../core/ffmpeg'
import './tools.css'

type Props = Pick<EditorProps, 'p' | 'files' | 't'> & {
  close: () => void
  proxy: (id: string, b: Blob | null, width: number, height: number) => void
}
type OperationName = Exclude<Operation, 'mux'>
type Config = [OperationName, LucideIcon, string, Format[]]
const operations = (t: Props['t']): Config[] => [
  ['convert', Film, t('Convertir video', 'Convert video'), ['mp4', 'webm']],
  ['compress', Minimize, t('Comprimir video', 'Compress video'), ['mp4', 'webm']],
  ['trim', Scissors, t('Recortar', 'Trim'), ['mp4', 'webm']],
  ['concat', Combine, t('Unir videos', 'Join videos'), ['mp4', 'webm']],
  ['extract', FileAudio, t('Extraer audio', 'Extract audio'), ['wav', 'mp3', 'ogg', 'flac']],
  ['audio', AudioLines, t('Convertir audio', 'Convert audio'), ['mp3', 'wav', 'ogg', 'flac']],
  ['combine', Clapperboard, t('Sustituir audio', 'Replace audio'), ['mp4', 'webm']],
  ['mute', VolumeX, t('Quitar audio', 'Remove audio'), ['mp4', 'webm']],
  ['gif', Play, t('Crear GIF', 'Create GIF'), ['gif']],
  ['frame', Camera, t('Fotograma', 'Still frame'), ['png', 'jpg']],
  ['thumb', ImageIcon, t('Miniatura', 'Thumbnail'), ['jpg', 'png']],
  ['resize', Maximize, t('Resolución', 'Resolution'), ['mp4', 'webm']],
  ['aspect', Crop, t('Relación de aspecto', 'Aspect ratio'), ['mp4', 'webm']],
  ['proxy', MonitorPlay, t('Proxies de video', 'Video proxies'), ['webm']],
]
const sizes = [
  [1280, 720],
  [1920, 1080],
  [720, 1280],
  [1080, 1920],
  [1080, 1080],
  [1080, 1350],
  [1080, 720],
  [1680, 720],
  [854, 480],
  [640, 360],
]
const label: Record<Format, string> = {
  mp4: 'MP4 · H.264',
  webm: 'WebM · VP8',
  jpg: 'JPEG',
  png: 'PNG',
  gif: 'GIF',
  wav: 'WAV · PCM 16',
  flac: 'FLAC',
  ogg: 'Ogg · Vorbis',
  mp3: 'MP3',
}
const bytes = (b: number) =>
  b < 1024 * 1024 ? Math.round(b / 1024) + ' KiB' : (b / 1024 / 1024).toFixed(2) + ' MiB'
type Result = { url: string; name: string; info: string }
export function Tools({ p, files, t, close, proxy }: Props) {
  const ops = operations(t)
  const active = useRef<AbortController | null>(null)
  const [op, setOp] = useState<OperationName>('convert')
  const [, Icon, title, formats] = ops.find((x) => x[0] === op)!
  const [format, setFormat] = useState<Format>('mp4')
  const [result, setResult] = useState<Result>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [width, W] = useState(1280),
    [height, H] = useState(720)
  const [local, setLocal] = useState<(File | undefined)[]>([])
  const [chosen, setChosen] = useState<string[]>([])
  const isProxy = op === 'proxy',
    two = op === 'concat' || op === 'combine'
  const sound = op === 'audio' || op === 'extract'
  const still = op === 'frame' || op === 'thumb'
  const video = !sound && !still && op !== 'gif'
  const box = op === 'concat' || op === 'resize' || op === 'aspect'
  const interval = op === 'trim' || op === 'gif'
  const options = (i: number) =>
    p.assets.filter(
      (a) =>
        files.has(a.id) &&
        ((i === 0 && sound) || (i === 1 && op === 'combine')
          ? a.kind === 'audio' || (a.kind === 'video' && a.hasAudio)
          : a.kind === 'video'),
    )
  const pick = (i: number) => {
    const choices = options(i)
    const first = chosen[0] ?? options(0)[0]?.id
    return (
      choices.find((a) => chosen[i] === a.id) ??
      (i ? choices.find((a) => a.id !== first) : undefined) ??
      choices[0]
    )
  }
  const asset = pick(0)
  const source = (i: number) => (!isProxy && local[i] ? local[i] : files.get(pick(i)?.id))
  const selected = source(0)
  const blocked = !selected || (two && !source(1))
  const preview = isProxy && asset?.proxy && files.has(asset.id + ':proxy') ? asset.proxy : null
  useEffect(() => () => active.current?.abort(), [])
  useEffect(
    () => () => {
      if (result) URL.revokeObjectURL(result.url)
    },
    [result],
  )
  function reset() {
    setResult(undefined)
    setError('')
    setProgress(0)
  }
  function switchTo([next, , , out]: Config) {
    setOp(next)
    setFormat(out[0])
    reset()
    W(next === 'thumb' || next === 'gif' ? 480 : 1280)
    H(next === 'proxy' ? 360 : 720)
  }
  const descriptions: Partial<Record<OperationName, string>> = {
    proxy: t(
      'Copia de video sin audio para el monitor. El sonido se lee del original. Elige Proxy en la vista previa.',
      'Video-only monitor copy. Audio comes from the original. Select Proxy for preview.',
    ),
    combine: t(
      'El segundo archivo reemplaza la banda sonora. Se recorta o rellena con silencio hasta el fin del video.',
      'The second file replaces the soundtrack. It is trimmed or padded with silence to match the video.',
    ),
    compress: t(
      'Elige una tasa inferior a la original. La reducción depende del material.',
      'Choose a rate below the original. Size reduction depends on the source.',
    ),
    aspect: t(
      'Ajusta el video al lienzo con bandas negras donde sea necesario.',
      'Fit the source to a canvas with black padding when needed.',
    ),
    resize: t(
      'La imagen se estira hasta ocupar la resolución indicada.',
      'The image is stretched to fill the specified resolution.',
    ),
    concat: t(
      'El segundo video sigue al primero. Se ajustan al lienzo y se conserva el sonido de cada uno.',
      'The second video follows the first. Both are fitted to the canvas and retain their audio.',
    ),
    gif: t(
      'Bucle sin sonido y paleta de dos pasadas. Hasta 30 segundos.',
      'Silent loop with two-pass palette generation. Up to 30 seconds.',
    ),
  }
  function sourceRow(i: number) {
    const media = pick(i),
      external = isProxy ? undefined : local[i]
    const caption = i
      ? op === 'combine'
        ? t('Nuevo audio', 'New audio')
        : t('Segundo video', 'Second video')
      : t('Archivo de origen', 'Source file')
    return (
      <div className="mt-source">
        <div>{caption}</div>
        <div className="mt-pick">
          <select
            aria-label={caption}
            value={external ? '' : (media?.id ?? '')}
            onChange={(e) => {
              const chosenId = e.target.value
              setLocal((prev) => {
                const list = [...prev]
                list[i] = undefined
                return list
              })
              setChosen((prev) => {
                const list = [...prev]
                list[i] = chosenId
                return list
              })
            }}
          >
            {(external || !media) && (
              <option value="" disabled>
                {external?.name ??
                  (isProxy
                    ? t('Importa un video al proyecto', 'Import a video to the project')
                    : t('Elegir archivo local', 'Choose a local file'))}
              </option>
            )}
            {options(i).map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
          {!isProxy && (
            <label className="mt-browse">
              <FolderOpen size={15} />
              {t('Disco', 'Disk')}
              <input
                type="file"
                aria-label={caption + ' · ' + t('Disco', 'Disk')}
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  e.target.value = ''
                  if (f)
                    setLocal((prev) => {
                      const list = [...prev]
                      list[i] = f
                      return list
                    })
                }}
              />
            </label>
          )}
        </div>
        {external ? (
          <small>
            {bytes(external.size)} · {t('Solo para esta operación', 'Only for this operation')}
          </small>
        ) : (
          media && (
            <small>
              {media.width > 0 ? `${media.width} × ${media.height} · ` : ''}
              {media.duration.toFixed(2)} s · {bytes(media.size)}
            </small>
          )
        )}
      </div>
    )
  }
  async function process(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (blocked || busy || !selected) return
    const form = new FormData(e.currentTarget)
    const abort = new AbortController()
    active.current = abort
    const num = (name: string) => (form.has(name) ? Number(form.get(name)) : undefined)
    const cfg: ToolOptions = {
      format,
      op,
      width: box || op === 'gif' || op === 'thumb' ? width : undefined,
      height: box || isProxy ? height : undefined,
      start: num('start'),
      duration: num('duration'),
      videoKbps: num('videoKbps'),
      audioKbps: num('audioKbps'),
      fps: num('fps'),
      rate: num('rate'),
      signal: abort.signal,
      onTime: setProgress,
    }
    setBusy(true)
    reset()
    try {
      if (isProxy && asset && height >= asset.height)
        throw new Error(
          t('Selecciona una altura menor que la del original.', 'Choose a height below the source height.'),
        )
      const { blob, info } = await runTool(two ? [selected, source(1)!] : [selected], cfg)
      abort.signal.throwIfAborted()
      const v = info.streams.find((s) => s.codec_type === 'video')
      if (isProxy && asset && v?.width && v.height) {
        if (
          !Number.isFinite(Number(info.format.duration)) ||
          Math.abs(Number(info.format.duration) - asset.duration) > Math.max(0.25, 2 / (asset.fps || 24))
        )
          throw new Error(
            t(
              'La duración del proxy no coincide con el original.',
              'Proxy duration differs from the original.',
            ),
          )
        proxy(asset.id, blob, v.width, v.height)
      }
      const details = [
        v && `${v.width} × ${v.height}`,
        ...info.streams.map((s) => s.codec_name),
        info.format.duration && Number(info.format.duration).toFixed(2) + ' s',
        bytes(blob.size),
      ]
        .filter(Boolean)
        .join(' · ')
      const base = ((!isProxy && local[0]?.name) || asset?.name || 'media')
        .replace(/\.[^.]*$/, '')
        .replace(/[^\w. -]/g, '_')
      setResult({ url: URL.createObjectURL(blob), name: `${base}-${op}.${format}`, info: details })
    } catch (e) {
      setError(
        abort.signal.aborted
          ? t('Proceso cancelado.', 'Processing cancelled.')
          : t('Revisa los archivos y los parámetros. ', 'Check the files and parameters. ') +
              (e instanceof Error ? e.message : String(e)),
      )
    } finally {
      active.current = null
      setBusy(false)
    }
  }
  const number = (key: string, title: string, min: number, max: number, def: number, step: number = 1) => (
    <label>
      {title}
      <input type="number" name={key} min={min} max={max} step={step} defaultValue={def} required />
    </label>
  )
  return (
    <section className="ms-tools">
      <header>
        <h2>{t('Herramientas multimedia', 'Media Tools')}</h2>
        <small>FFmpeg · WebAssembly</small>
        <button
          className="icon"
          aria-label={t('Cerrar', 'Close')}
          onClick={() => {
            active.current?.abort()
            close()
          }}
        >
          <X size={17} />
        </button>
      </header>
      <div className="mt-layout">
        <nav aria-label={t('Herramientas', 'Tools')}>
          {ops.map((entry) => {
            const [name, Symbol, text] = entry
            return (
              <button
                key={name}
                disabled={busy}
                aria-pressed={op === name}
                onClick={() => {
                  if (name !== op) switchTo(entry)
                }}
              >
                <Symbol size={15} />
                {text}
              </button>
            )
          })}
        </nav>
        <form key={op} onSubmit={process} onChange={reset}>
          <h3>
            <Icon size={20} />
            {title}
          </h3>
          <p>
            {descriptions[op] ??
              t(
                'Trabaja sobre el archivo original. La línea de tiempo permanece intacta.',
                'Process the source file. The timeline stays unchanged.',
              )}
          </p>
          <fieldset disabled={busy}>
            {sourceRow(0)}
            {two && sourceRow(1)}
            {preview && asset && (
              <div className="mt-proxy">
                <span>
                  Proxy · {preview.width} × {preview.height} · {bytes(preview.size)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    proxy(asset.id, null, 0, 0)
                    reset()
                  }}
                >
                  {t('Quitar proxy', 'Remove proxy')}
                </button>
              </div>
            )}
            <div className="mt-fields">
              <label>
                {t('Formato', 'Format')}
                <select
                  value={format}
                  disabled={formats.length === 1}
                  onChange={(e) => setFormat(e.target.value as Format)}
                >
                  {formats.map((f) => (
                    <option key={f} value={f}>
                      {label[f]}
                    </option>
                  ))}
                </select>
              </label>
              {video &&
                number(
                  'videoKbps',
                  'Video · kb/s',
                  32,
                  100000,
                  op === 'compress' ? 950 : isProxy ? 1200 : 3000,
                )}
              {((video && !isProxy && op !== 'mute') || ['mp3', 'ogg'].includes(format)) &&
                number(
                  'audioKbps',
                  'Audio · kb/s',
                  ['webm', 'ogg'].includes(format) ? 64 : 16,
                  ['webm', 'ogg'].includes(format) ? 160 : 320,
                  op === 'compress' ? 96 : 160,
                )}
              {sound && format !== 'ogg' && (
                <label>
                  {t('Frecuencia · Hz', 'Sample rate · Hz')}
                  <select name="rate" defaultValue="48000">
                    <option>44100</option>
                    <option>48000</option>
                  </select>
                </label>
              )}
              {(interval || still) && number('start', t('Inicio · s', 'Start · s'), 0, 86400, 0, 0.001)}
              {interval &&
                number(
                  'duration',
                  t('Duración · s', 'Duration · s'),
                  0.001,
                  op === 'gif' ? 30 : 86400,
                  op === 'gif' ? 3 : 5,
                  0.001,
                )}
              {(op === 'gif' || op === 'concat') &&
                number('fps', 'FPS', 1, op === 'gif' ? 30 : 60, op === 'gif' ? 12 : 30)}
              {box && (
                <label>
                  {t('Lienzo', 'Canvas')}
                  <select
                    value={sizes.findIndex(([w, h]) => w === width && h === height)}
                    onChange={(e) => {
                      const size = sizes[Number(e.target.value)]
                      if (size) {
                        W(size[0])
                        H(size[1])
                      }
                    }}
                  >
                    <option disabled value={-1}>
                      {t('Personalizado', 'Custom')}
                    </option>
                    {sizes.map(([w, h], i) => (
                      <option key={i} value={i}>
                        {w} × {h}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {(box || op === 'gif' || op === 'thumb') && (
                <label>
                  {t('Ancho · px', 'Width · px')}
                  <input
                    type="number"
                    min={16}
                    max={op === 'gif' ? 1280 : 4096}
                    step={2}
                    value={width || ''}
                    onChange={(e) => W(+e.target.value)}
                    required
                  />
                </label>
              )}
              {(box || isProxy) && (
                <label>
                  {t('Alto · px', 'Height · px')}
                  <input
                    type="number"
                    min={16}
                    max={isProxy ? 1080 : 4096}
                    step={2}
                    value={height || ''}
                    onChange={(e) => H(+e.target.value)}
                    required
                  />
                </label>
              )}
              {isProxy && (
                <div className="mt-presets">
                  {[360, 480, 720].map((h) => (
                    <button
                      key={h}
                      type="button"
                      aria-pressed={height === h}
                      onClick={() => {
                        H(h)
                        reset()
                      }}
                    >
                      {h}p
                    </button>
                  ))}
                </div>
              )}
            </div>
          </fieldset>
          <div className="mt-status" aria-live="polite">
            {busy && (
              <>
                <progress />
                <span>
                  {progress > 0
                    ? `${progress.toFixed(1)} s`
                    : t('Procesando localmente…', 'Processing locally…')}
                </span>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            {result && (
              <div>
                <Check size={16} />
                {result.info}
              </div>
            )}
          </div>
          <footer>
            <small>
              {t('Entrada total', 'Total input')} ≤ 512 MiB
              <br />
              {t('Procesamiento local', 'Local processing') + ' · ≤ 9 Mpx'}
            </small>
            {result && (
              <a href={result.url} download={result.name}>
                <Download size={14} />
                {t('Descargar', 'Download')}
              </a>
            )}
            {busy ? (
              <button key="cancel" type="button" onClick={() => active.current?.abort()}>
                {t('Cancelar', 'Cancel')}
              </button>
            ) : (
              <button key="submit" type="submit" className="primary" disabled={blocked}>
                {isProxy
                  ? preview
                    ? t('Regenerar', 'Regenerate')
                    : t('Crear proxy', 'Create proxy')
                  : t('Procesar', 'Process')}
              </button>
            )}
          </footer>
        </form>
      </div>
    </section>
  )
}
