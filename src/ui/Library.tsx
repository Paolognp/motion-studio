import { useState, useEffect, useRef } from 'react'
import {
  FilePlus2,
  Film,
  Image,
  AudioLines,
  Plus,
  Star,
  Trash2,
  Link2,
  Ellipsis,
  Search,
  Grid2x2,
  List,
  ChevronLeft,
  Type,
  Shapes,
  Scissors,
  Music2,
  FolderOpen,
  Subtitles,
} from 'lucide-react'
import type { EditorProps } from '../app/types'
import { type Asset, tc, end, clipOf, trackOf, sound, clamp } from '../core/model'
import { writeCaptions } from '../core/captions'
import { download } from '../core/format'
import { effects, makeEffect } from '../core/effects'
import { split } from '../core/timeline'
type Props = EditorProps & { pick: (id?: string) => void; ingest: (f: File[]) => void }
export function Library(u: Props) {
  const { p, s, t, files, edit, pick, insert, ws } = u
  const [q, setQ] = useState(''),
    [bin, setBin] = useState(''),
    [sort, setSort] = useState('date'),
    [list, setList] = useState(false),
    [source, setSource] = useState(''),
    [favorite, fav] = useState(false)
  const a = p.assets.find((a) => a.id === source)
  useEffect(() => {
    setSource('')
  }, [ws, p.id])
  function update(a: Asset, patch: Partial<Asset>) {
    edit(t('Medios', 'Media'), (_, p) =>
      Object.assign(
        p.assets.find((b) => b.id === a.id)!,
        patch,
      ),
    )
  }
  function remove(a: Asset) {
    const tracks = p.sequences.flatMap((s) => s.tracks),
      used = tracks.flatMap((t) => t.clips).filter((c) => c.assetId === a.id)
    if (tracks.some((t) => t.locked && t.clips.some((c) => c.assetId === a.id)))
      return u.notify(t('Hay clips bloqueados', 'Clips are locked'))
    if (
      confirm(
        t(
          '¿Quitar de la biblioteca y eliminar los clips vinculados?',
          'Remove from library and delete linked clips?',
        ) +
          ' ' +
          a.name +
          ' · ' +
          used.length +
          ' clips',
      )
    )
      edit(t('Quitar', 'Remove'), (_, p) => {
        p.assets = p.assets.filter((b) => b.id !== a.id)
        p.sequences.forEach((s) =>
          s.tracks.forEach((t) => {
            t.clips = t.clips.filter((c) => c.assetId !== a.id)
          }),
        )
      })
  }
  if (ws === 'captions') return <Cues {...u} />
  if (ws === 'motion') return <Graphics {...u} />
  if (ws === 'color' || ws === 'composite') return <Effects {...u} />
  if (a)
    return <Source key={a.id} {...u} a={a} back={() => setSource('')} update={(patch) => update(a, patch)} />
  const shown = p.assets
    .filter(
      (a) =>
        (!favorite || a.favorite) &&
        (!bin || a.bin === bin) &&
        [a.name, a.tags, a.codec].join(' ').toLowerCase().includes(q.toLowerCase()),
    )
    .sort((a, b) =>
      sort === 'name' ? a.name.localeCompare(b.name) : sort === 'size' ? b.size - a.size : a.date - b.date,
    )
  return (
    <div
      className="bin stack"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        if (e.dataTransfer.files.length) {
          e.preventDefault()
          e.stopPropagation()
          u.ingest([...e.dataTransfer.files])
        }
      }}
    >
      <div className="row">
        <strong>{t('Medios', 'Media')}</strong>
        <small>{p.assets.length}</small>
        <i className="spacer" />
        <button className="icon" title={t('Vista', 'View')} onClick={() => setList(!list)}>
          {list ? <Grid2x2 /> : <List />}
        </button>
        <button className="icon" title={t('Importar', 'Import')} onClick={() => pick()}>
          <FilePlus2 />
        </button>
      </div>
      <div className="row">
        <label className="search">
          <Search />
          <input
            value={q}
            placeholder={t('Buscar medios', 'Search media')}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <button
          className={'icon ' + (favorite ? 'active' : '')}
          onClick={() => fav(!favorite)}
          title={t('Favoritos', 'Favorites')}
        >
          <Star />
        </button>
      </div>
      <div className="row filters">
        <FolderOpen />
        <select value={bin} aria-label="Bin" onChange={(e) => setBin(e.target.value)}>
          <option value="">{t('Todo', 'All')}</option>
          {[...new Set(p.assets.map((a) => a.bin).filter(Boolean))].map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <select value={sort} aria-label={t('Orden', 'Sort')} onChange={(e) => setSort(e.target.value)}>
          <option value="date">{t('Fecha', 'Date')}</option>
          <option value="name">{t('Nombre', 'Name')}</option>
          <option value="size">{t('Tamaño', 'Size')}</option>
        </select>
      </div>
      {!p.assets.length && (
        <button className="dropbox" onClick={() => pick()}>
          <FilePlus2 size={26} />
          {t('Importa o arrastra tus archivos', 'Import or drop your files')}
          <small>{t('Video, imágenes, audio y subtítulos', 'Video, images, audio and captions')}</small>
        </button>
      )}
      <div className={'resources ' + (list ? 'list' : '')}>
        {shown.map((a) => {
          const missing = !files.has(a.id)
          return (
            <div
              key={a.id}
              className="asset"
              draggable={!missing}
              onDragStart={(e) => {
                e.dataTransfer.setData('asset', a.id)
                e.dataTransfer.effectAllowed = 'copyMove'
              }}
              data-testid={'asset-' + a.name}
            >
              <button
                className="thumb"
                title={a.name}
                onClick={() => {
                  u.pause()
                  setSource(a.id)
                }}
              >
                {a.thumb ? <img src={a.thumb} alt="" /> : <AudioLines />}
                <span>{tc(Math.round(a.duration * s.fps), s.fps).slice(3)}</span>
                {a.favorite && <Star className="fav" />}
                {missing && <b>{t('Falta', 'Missing')}</b>}
              </button>
              <div className="row">
                {a.kind === 'image' ? <Image /> : a.kind === 'audio' ? <Music2 /> : <Film />}
                <span title={a.name}>{a.name}</span>
              </div>
              <div className="row assetActions">
                <button
                  title={t('Detalles', 'Details')}
                  className="icon"
                  onClick={() => {
                    u.pause()
                    setSource(a.id)
                  }}
                >
                  <Ellipsis />
                </button>
                <button title={t('Quitar', 'Remove')} className="icon" onClick={() => remove(a)}>
                  <Trash2 />
                </button>
                <i className="spacer" />
                <button
                  className="icon add"
                  data-testid={'add-' + a.name}
                  title={missing ? t('Vincular', 'Relink') : t('Añadir a la secuencia', 'Add to sequence')}
                  onClick={() => (missing ? pick(a.id) : insert(a.kind, a.id))}
                >
                  {missing ? <Link2 /> : <Plus />}
                </button>
              </div>
            </div>
          )
        })}
      </div>
      {p.assets.length > 0 && (
        <small className="muted">
          {t(
            'Arrastra a una pista o usa +. Abre la miniatura para marcar entrada y salida.',
            'Drag to a track or use +. Open the thumbnail to set in and out.',
          )}
        </small>
      )}
    </div>
  )
}
function Source({
  a,
  back,
  t,
  files,
  insert,
  s,
  pick,
  update,
}: Props & { a: Asset; back: () => void; update: (v: Partial<Asset>) => void }) {
  const [url, setUrl] = useState(''),
    ref = useRef<HTMLVideoElement>(null),
    duration = Math.max(1, Math.round(a.duration * s.fps)),
    [start, setStart] = useState(0),
    [stop, setStop] = useState(duration)
  const blob = files.get(a.id)
  useEffect(() => {
    if (blob) {
      const url = URL.createObjectURL(blob)
      setUrl(url)
      return () => URL.revokeObjectURL(url)
    }
  }, [blob])
  const mark = (i: boolean) => {
    const at = Math.round((ref.current?.currentTime ?? 0) * s.fps)
    if (i) setStart(clamp(at, 0, stop - 1))
    else setStop(clamp(at, start + 1, duration))
  }
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || document.querySelector('dialog[open]')) return
      if (['i', 'o'].includes(e.key.toLowerCase())) mark(e.key.toLowerCase() === 'i')
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  })
  function add(mode: 'video' | 'audio' | 'both') {
    ref.current?.pause()
    insert(mode === 'audio' ? 'audio' : a.kind, a.id, undefined, undefined, {
      offset: start,
      duration: stop - start,
      audio: { ...sound(), mute: mode === 'video' },
    })
  }
  return (
    <div className="stack bin source">
      <div className="row">
        <button onClick={back}>
          <ChevronLeft />
          {t('Origen', 'Source')}
        </button>
        <i className="spacer" />
        <button
          className="icon"
          title={t('Favorito', 'Favorite')}
          onClick={() => update({ favorite: !a.favorite })}
        >
          <Star fill={a.favorite ? 'currentColor' : 'none'} />
        </button>
      </div>
      {blob ? (
        a.kind === 'image' ? (
          <img src={url} alt={a.name} />
        ) : (
          <>
            <video
              src={url || undefined}
              ref={ref}
              controls
              playsInline
              style={{ height: a.kind === 'audio' ? 50 : 146 }}
            />
            <div className="row">
              <button onClick={() => mark(true)}>I · {tc(start, s.fps).slice(3)}</button>
              <button onClick={() => mark(false)}>O · {tc(stop, s.fps).slice(3)}</button>
            </div>
          </>
        )
      ) : (
        <button onClick={() => pick(a.id)}>
          <Link2 />
          {t('Vincular', 'Relink')}
        </button>
      )}
      {blob && (
        <>
          <button className="primary" onClick={() => add('both')}>
            <Plus />
            {t('Añadir selección', 'Append selection')}
          </button>
          {a.kind === 'video' && a.hasAudio && (
            <div className="row">
              <button onClick={() => add('video')}>+ Video</button>
              <button onClick={() => add('audio')}>+ Audio</button>
            </div>
          )}
        </>
      )}
      <small>
        {[
          a.codec,
          a.width ? a.width + ' × ' + a.height : '',
          a.fps ? a.fps + ' fps' : '',
          a.sampleRate ? a.sampleRate + ' Hz · ' + a.channels + ' ch' : '',
          a.duration.toFixed(3) + ' s',
          (a.size / 1048576).toFixed(2) + ' MiB',
          new Date(a.date).toLocaleDateString(),
        ]
          .filter(Boolean)
          .join(' · ')}
      </small>
      {(['name', 'bin', 'tags'] as const).map((k, i) => (
        <label key={k}>
          {[t('Nombre', 'Name'), t('Carpeta', 'Bin'), t('Etiquetas', 'Tags')][i]}
          <input
            defaultValue={a[k]}
            onBlur={(e) => {
              if (e.target.value !== a[k] && (k !== 'name' || e.target.value)) update({ [k]: e.target.value })
            }}
          />
        </label>
      ))}
    </div>
  )
}
function Effects({ t, lang, clip, change }: Props) {
  return (
    <div className="stack bin">
      <strong>{t('Efectos', 'Effects')}</strong>
      <small>
        {t(
          'Selecciona un clip. Ajusta los parámetros en el inspector.',
          'Select a clip. Adjust parameters in the inspector.',
        )}
      </small>
      {Object.entries(effects).map(([id, e]) => (
        <button
          key={id}
          disabled={!clip || clip.kind === 'audio'}
          onClick={() => clip && change({ effects: [...clip.effects, makeEffect(id)] })}
        >
          <Plus />
          {e[lang]}
        </button>
      ))}
    </div>
  )
}
function Graphics({ t, s, insert }: Props) {
  return (
    <div className="stack bin">
      <strong>{t('Títulos y gráficos', 'Titles & graphics')}</strong>
      {['text', 'lower', 'typewriter', 'counter', 'rect', 'circle', 'triangle', 'line', 'arrow', 'bar'].map(
        (shape, i) => {
          const name = [
            t('Título', 'Title'),
            t('Rótulo inferior', 'Lower third'),
            t('Máquina de escribir', 'Typewriter'),
            t('Contador', 'Counter'),
            t('Rectángulo', 'Rectangle'),
            t('Círculo', 'Circle'),
            t('Triángulo', 'Triangle'),
            t('Línea', 'Line'),
            t('Flecha', 'Arrow'),
            t('Barra animada', 'Animated bar'),
          ][i]
          return (
            <button
              key={shape}
              onClick={() =>
                insert(i < 4 ? 'text' : 'graphic', undefined, undefined, undefined, {
                  shape,
                  text: i === 3 ? '100' : name,
                  name,
                  color: i < 4 ? '#ffffff' : '#a589ff',
                  fontSize: Math.round(s.height * (i >= 4 ? 0.24 : i === 1 ? 0.046 : 0.09)),
                  ...(i === 1
                    ? {
                        x: -s.width * 0.23,
                        y: s.height * 0.33,
                        bg: '#352780',
                        transition: { type: 'left', frames: s.fps, ease: 'out' as const },
                      }
                    : {}),
                })
              }
            >
              {i < 4 ? <Type /> : <Shapes />}
              {name}
            </button>
          )
        },
      )}
    </div>
  )
}
function Cues({ t, insert, pick, s, clip, frame, edit, seek, select }: Props) {
  const cues = s.tracks
    .flatMap((t) => t.clips)
    .filter((c) => c.kind === 'caption')
    .sort((a, b) => a.start - b.start)
  const next = clip && cues[cues.indexOf(clip) + 1]
  return (
    <div className="bin stack">
      <strong>{t('Subtítulos', 'Captions')}</strong>
      <button onClick={() => insert('caption')}>
        <Plus />
        {t('Nuevo subtítulo', 'New caption')}
      </button>
      <button onClick={() => pick()}>
        <Subtitles />
        {t('Importar', 'Import')} SRT / VTT
      </button>
      <div className="row">
        {['SRT', 'VTT'].map((format) => (
          <button
            key={format}
            disabled={!cues.length}
            onClick={() =>
              download(
                new Blob([writeCaptions(cues, s.fps, format === 'VTT')], { type: 'text/plain' }),
                s.name + '.' + format.toLowerCase(),
              )
            }
          >
            ↓ {format}
          </button>
        ))}
      </div>
      {clip?.kind === 'caption' && !trackOf(s, clip.id)?.locked && (
        <div className="row">
          <button
            disabled={frame <= clip.start || frame >= end(clip)}
            onClick={() => edit(t('Dividir', 'Split'), (s) => split(trackOf(s, clip.id)!, clip.id, frame))}
          >
            <Scissors />
            {t('Dividir', 'Split')}
          </button>
          <button
            disabled={!next || trackOf(s, clip.id) !== trackOf(s, next.id)}
            onClick={() =>
              edit(t('Unir', 'Merge'), (s) => {
                const c = clipOf(s, clip.id)!
                c.duration = Math.max(end(c), end(next!)) - c.start
                c.text += ' ' + next!.text
                const t = trackOf(s, c.id)!
                t.clips = t.clips.filter((c) => c.id !== next!.id)
              })
            }
          >
            {t('Unir', 'Merge')}
          </button>
        </div>
      )}
      {cues.map((c) => (
        <button
          key={c.id}
          className={'cue ' + (clip === c ? 'active' : '')}
          onClick={() => {
            seek(c.start)
            select([c.id])
          }}
        >
          <small>{tc(c.start, s.fps)}</small>
          {c.text}
        </button>
      ))}
    </div>
  )
}
