import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  ArrowDown,
  ArrowUp,
  AudioLines,
  Captions,
  Film,
  ImageIcon,
  Shapes,
  Trash2,
  Type,
  X,
} from 'lucide-react'
import type { EditorProps } from '../app/types'
import { type Kind, type Marker, type Track, clamp, makeTrack, tc, uid } from '../core/model'
import { closeGaps } from '../core/timeline'

export const trackIcon = {
  video: Film,
  audio: AudioLines,
  text: Type,
  graphic: Shapes,
  caption: Captions,
  image: ImageIcon,
}
type T = EditorProps['t']
function TLDialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const dlg = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dlg.current
    el?.showModal()
    return () => el?.close()
  }, [])
  return createPortal(
    <dialog
      ref={dlg}
      aria-label={title}
      onCancel={close}
      className="tl-dialog"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div>
        <div className="tl-dialog-head">
          <strong>{title}</strong>
          <button aria-label="×" onClick={close}>
            <X size={15} />
          </button>
        </div>
        {children}
      </div>
    </dialog>,
    document.body,
  )
}
export function NewTrack({ ed, close }: { ed: EditorProps; close: () => void }) {
  const { t, s, edit } = ed
  const names: Record<Kind, string> = {
    video: t('Video', 'Video'),
    audio: 'Audio',
    text: t('Texto', 'Text'),
    caption: t('Subtítulos', 'Captions'),
    graphic: t('Gráficos', 'Graphics'),
    image: t('Imagen', 'Image'),
  }
  function add(kind: Kind) {
    const first = kind === 'caption' ? 'CC' : kind === 'text' ? 'T' : kind[0].toUpperCase()
    let index = 1
    while (s.tracks.some((tr) => tr.name === first + index)) index++
    const track = makeTrack(kind, first + index)
    edit(t('Añadir pista', 'Add track'), (draft) => {
      if (kind === 'audio') draft.tracks.push(track)
      else draft.tracks.unshift(track)
    })
    close()
  }
  return (
    <TLDialog title={t('Añadir pista', 'Add track')} close={close}>
      <div className="tl-add-grid">
        {(Object.keys(names) as Kind[]).map((k) => {
          const Icon = trackIcon[k]
          return (
            <button key={k} data-testid={'add-track-' + k} onClick={() => add(k)}>
              <Icon size={18} />
              {names[k]}
            </button>
          )
        })}
      </div>
    </TLDialog>
  )
}
export function TrackSettings({ ed, tr, close }: { ed: EditorProps; tr: Track; close: () => void }) {
  const { t, s, edit, ids, select } = ed
  const pos = s.tracks.indexOf(tr)
  const [name, setName] = useState(tr.name)
  const modify = (fn: (d: Track) => void, id?: string) =>
    edit(t('Pista', 'Track') + ' · ' + tr.name, (d) => fn(d.tracks[pos]), id)
  const move = (delta: number) =>
    edit(t('Orden de pistas', 'Reorder tracks'), (d) => {
      const [moved] = d.tracks.splice(pos, 1)
      d.tracks.splice(pos + delta, 0, moved)
    })
  const remove = () => {
    if (
      !window.confirm(
        t('¿Eliminar pista y sus clips?', 'Delete track and its clips?') + ' (' + tr.clips.length + ')',
      )
    )
      return
    edit(t('Eliminar pista', 'Delete track'), (d) => {
      d.tracks.splice(pos, 1)
    })
    select(ids.filter((id) => !tr.clips.some((c) => c.id === id)))
    close()
  }
  const rename = () => {
    if (name.trim() && name.trim() !== tr.name)
      modify((d) => {
        d.name = name.trim()
      })
  }
  return (
    <TLDialog title={t('Pista', 'Track') + ' · ' + tr.name} close={close}>
      <label>
        {t('Nombre', 'Name')}
        <input
          value={name}
          onBlur={rename}
          maxLength={60}
          onChange={(ev) => setName(ev.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
        />
      </label>
      <label>
        {t('Altura', 'Height')} · {tr.height}px
        <input
          type="range"
          min={40}
          max={150}
          value={tr.height}
          onChange={(ev) =>
            modify((d) => {
              d.height = +ev.target.value
            }, 'track-height-' + tr.id)
          }
        />
      </label>
      <label>
        {t('Volumen', 'Volume')} · {Math.round(tr.audio.volume * 100)}%
        <input
          type="range"
          min={0}
          max={200}
          value={Math.round(tr.audio.volume * 100)}
          onChange={(ev) =>
            modify((d) => {
              d.audio.volume = +ev.target.value / 100
            }, 'track-vol-' + tr.id)
          }
        />
      </label>
      <div className="tl-form-row">
        <button disabled={!pos || tr.locked} onClick={() => move(-1)}>
          <ArrowUp size={14} />
          {t('Subir', 'Raise')}
        </button>
        <button disabled={pos >= s.tracks.length - 1 || tr.locked} onClick={() => move(1)}>
          <ArrowDown size={14} />
          {t('Bajar', 'Lower')}
        </button>
        <button
          disabled={tr.locked || !tr.clips.length}
          onClick={() => {
            modify(closeGaps)
            close()
          }}
        >
          {t('Cerrar huecos', 'Close gaps')}
        </button>
      </div>
      <div className="tl-form-row">
        <button className="tl-danger" disabled={tr.locked || s.tracks.length < 2} onClick={remove}>
          <Trash2 size={15} />
          {t('Eliminar pista', 'Delete track')}
        </button>
        <button
          className="primary"
          onClick={() => {
            rename()
            close()
          }}
        >
          {t('Listo', 'Done')}
        </button>
      </div>
    </TLDialog>
  )
}
function saveMarkers(list: Marker[], fps: number, format: 'csv' | 'json') {
  const csv = (v: string | number) =>
    '"' +
    String(v)
      .replace(/^[\s]*[=+@\-]/, "'$&")
      .replaceAll('"', '""') +
    '"'
  const rows = list.map((m) =>
    [m.name, m.frame, tc(m.frame, fps), fps, m.category, m.description, m.color].map(csv).join(','),
  )
  const data =
    format === 'csv'
      ? '\uFEFFname,frame,timecode,fps,category,description,color\r\n' + rows.join('\r\n')
      : JSON.stringify({ fps, markers: list }, null, 2)
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([data], { type: format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json' }),
  )
  a.download = 'markers.' + format
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(a.href), 4000)
}
export function newMarker(frame: number, t: T, n: number): Marker {
  return {
    id: uid(),
    frame,
    name: t('Marcador ', 'Marker ') + (n + 1),
    category: t('Corte', 'Cut'),
    color: '#f3b454',
    description: '',
  }
}
export function MarkerEditor({ ed, item, close }: { ed: EditorProps; item: Marker; close: () => void }) {
  const { s, t, edit, seek } = ed
  const [m, set] = useState(item)
  const list = [...s.markers].sort((a, b) => a.frame - b.frame)
  const found = list.some((x) => x.id === m.id)
  function save() {
    if (!m.name.trim()) return
    edit(t('Guardar marcador', 'Save marker'), (draft) => {
      draft.markers = draft.markers.filter((x) => x.id !== m.id)
      draft.markers.push({ ...m, frame: clamp(Math.round(m.frame), 0, s.fps * 86400) })
    })
    close()
  }
  return (
    <TLDialog title={t('Marcadores', 'Markers')} close={close}>
      {!!list.length && (
        <>
          <div className="tl-markers">
            {list.map((x) => (
              <button
                key={x.id}
                className={x.id === m.id ? 'chosen' : ''}
                onClick={() => {
                  set(x)
                  seek(x.frame)
                }}
              >
                <i style={{ backgroundColor: x.color }} />
                {tc(x.frame, s.fps)} <span>{x.name}</span>
              </button>
            ))}
          </div>
          <div className="tl-form-row">
            <button onClick={() => set(newMarker(ed.frame, t, list.length))}>{t('Nuevo', 'New')}</button>
            <button onClick={() => saveMarkers(list, s.fps, 'csv')}>CSV ↓</button>
            <button onClick={() => saveMarkers(list, s.fps, 'json')}>JSON ↓</button>
          </div>
        </>
      )}
      <div className="tl-form-row">
        <label>
          {t('Nombre', 'Name')}
          <input value={m.name} maxLength={100} onChange={(e) => set({ ...m, name: e.target.value })} />
        </label>
        <label>
          Color
          <input type="color" value={m.color} onChange={(e) => set({ ...m, color: e.target.value })} />
        </label>
      </div>
      <div className="tl-form-row">
        <label>
          {t('Fotograma', 'Frame')}
          <input
            type="number"
            min={0}
            value={m.frame}
            onChange={(e) => set({ ...m, frame: +e.target.value })}
          />
        </label>
        <label>
          {t('Categoría', 'Category')}
          <input
            list="tl-categories"
            value={m.category}
            maxLength={60}
            onChange={(e) => set({ ...m, category: e.target.value })}
          />
        </label>
      </div>
      <datalist id="tl-categories">
        {[
          t('Corte', 'Cut'),
          t('Revisión', 'Review'),
          t('Capítulo', 'Chapter'),
          t('Evento', 'Event'),
          t('Música', 'Music'),
          t('Interés', 'Point of interest'),
        ].map((cat) => (
          <option key={cat}>{cat}</option>
        ))}
      </datalist>
      <label>
        {t('Descripción', 'Description')}
        <textarea
          value={m.description}
          maxLength={1000}
          onChange={(e) => set({ ...m, description: e.target.value })}
        />
      </label>
      <div className="tl-form-row">
        {found && (
          <button
            className="tl-danger"
            onClick={() => {
              edit(t('Eliminar marcador', 'Delete marker'), (d) => {
                d.markers = d.markers.filter((x) => x.id !== m.id)
              })
              close()
            }}
          >
            {t('Eliminar', 'Delete')}
          </button>
        )}
        <button className="primary" disabled={!m.name.trim()} onClick={save}>
          {t('Guardar', 'Save')}
        </button>
      </div>
    </TLDialog>
  )
}
