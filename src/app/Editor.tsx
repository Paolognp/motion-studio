import { lazy, Suspense, useEffect, useState, useRef, type PointerEvent } from 'react'
import {
  PanelLeft,
  PanelRight,
  History,
  Settings,
  Save,
  Keyboard,
  Boxes,
  Plus,
  Upload,
  Download,
  Archive,
  SlidersHorizontal,
  Undo2,
  Redo2,
  Clapperboard,
  Type,
  Scissors,
  Subtitles,
  Palette,
  Music2,
  Layers,
  FolderOpen,
  ChevronDown,
  Film,
  AudioLines,
  HardDrive,
} from 'lucide-react'
import {
  clipOf,
  trackOf,
  clamp,
  makeClip,
  makeSequence,
  makeTrack,
  sequence,
  lengthOf,
  end,
  type Project,
  type Files,
  type Asset,
  uid,
} from '../core/model'
import { freeze } from '../core/freeze'
import { probe, rasterizeSVG } from '../core/import'
import { clearAudio } from '../core/audio'
import { readCaptions } from '../core/captions'
import { download, pack } from '../core/format'
import type { Shared } from './preferences'
import { db, type Version } from './db'
import type { EditorProps, Workspace } from './types'
import { usePlayer } from './usePlayer'
import { useProject } from './useProject'
import { Timeline } from '../ui/Timeline'
import { Inspector } from '../ui/Inspector'
import { Library } from '../ui/Library'
import { Monitor } from '../ui/Monitor'
import { Modal } from '../ui/Modal'
import { Mixer } from '../ui/Mixer'
import '../styles/editor.css'
const Deliver = lazy(() => import('../ui/Deliver').then((m) => ({ default: m.Deliver })))
const Tools = lazy(() => import('../ui/Tools').then((m) => ({ default: m.Tools })))
type Props = Shared & { initial: Project; media: Files; autoPick: boolean; leave: () => void }
export default function Editor({
  initial,
  media,
  autoPick,
  leave,
  notify,
  t,
  prefs,
  settings,
  apply,
}: Props) {
  const [ws, setWs] = useState<Workspace>('edit'),
    [ids, select] = useState<string[]>([]),
    [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null)
  const [modal, show] = useState(''),
    [jobs, enableJobs] = useState(false),
    [busy, setBusy] = useState(''),
    [versions, setVersions] = useState<Version[]>([])
  const [big, expand] = useState(false),
    [left, hideLeft] = useState(false),
    [right, hideRight] = useState(false)
  const input = useRef<HTMLInputElement>(null),
    relink = useRef(''),
    live = useRef(true)
  const {
    p,
    files,
    addFiles,
    edit: mutate,
    past,
    future,
    undo,
    save,
    status,
  } = useProject(initial, media, t, notify, canvas)
  const s = sequence(p),
    clip = clipOf(s, ids[0]),
    player = usePlayer(s, files, notify)
  const { pause, frame, seek, toggle } = player
  const edit: EditorProps['edit'] = (...args) => {
    if (player.playing) pause()
    mutate(...args)
  }
  const change: EditorProps['change'] = (patch, label = t('Editar clip', 'Edit clip'), key) => {
    if (!clip || trackOf(s, clip.id)?.locked) return
    edit(
      label,
      (s) => {
        const c = clipOf(s, clip.id)
        if (c) Object.assign(c, patch)
      },
      key,
    )
  }
  const pick = (id = '') => {
    relink.current = id
    input.current?.click()
  }
  useEffect(() => {
    if (autoPick) pick()
    return () => {
      live.current = false
      clearAudio()
    }
  }, [])
  const insert: EditorProps['insert'] = (kind, id, trackId, at, patch) => {
    const asset = p.assets.find((a) => a.id === id)
    const name = asset?.name ?? (kind === 'caption' ? t('Subtítulo', 'Caption') : t('Título', 'Title'))
    let target = trackId ? s.tracks.find((t) => t.id === trackId) : undefined
    if (target?.locked || (target && (target.kind === 'audio') !== (kind === 'audio'))) return
    const available = s.tracks.filter((t) => !t.locked)
    if (!target) {
      if (kind === 'video') target = available.filter((t) => t.kind === 'video').at(-1)
      else if (kind === 'image') target = available.find((t) => t.kind === 'image' || t.kind === 'video')
      else target = available.find((t) => t.kind === kind)
    }
    const start =
      at ?? (kind === 'video' && target ? target.clips.reduce((m, c) => Math.max(m, end(c)), 0) : frame)
    const duration = asset
      ? Math.max(1, Math.round(asset.duration * s.fps))
      : s.fps * (kind === 'caption' ? 2 : 3)
    const c = makeClip(kind, name, start, duration, id)
    c.fontSize = Math.round(s.height * 0.1)
    if (kind === 'caption')
      Object.assign(c, {
        y: Math.round(s.height * 0.36),
        fontSize: Math.round(s.height * 0.052),
        bg: '#11111ddd',
      })
    Object.assign(c, patch)
    const tr =
      target ??
      makeTrack(kind, kind.slice(0, 1).toUpperCase() + (s.tracks.filter((t) => t.kind === kind).length + 1))
    edit(t('Añadir', 'Add') + ' · ' + c.name, (s) => {
      const dest = s.tracks.find((t) => t.id === tr.id)
      if (dest) dest.clips.push(c)
      else {
        tr.clips.push(c)
        if (kind === 'audio') s.tracks.push(tr)
        else s.tracks.unshift(tr)
      }
    })
    select([c.id])
    seek(c.start)
  }
  const ingest = async (list: File[]) => {
    if (!list.length || busy) return
    pause()
    const id = relink.current
    relink.current = ''
    const additions: Asset[] = [],
      blobs: Files = new Map(),
      errors: string[] = []
    try {
      for (const source of list) {
        let file = source
        setBusy(t('Analizando', 'Analyzing') + ' · ' + file.name)
        try {
          if (/\.(srt|vtt)$/i.test(file.name) && !id) {
            if (file.size > 2000000) throw Error('SRT/VTT · 2 MB')
            const clips = readCaptions(await file.text(), s),
              track = makeTrack('caption', file.name)
            track.clips = clips
            edit('SRT / VTT', (s) => s.tracks.unshift(track))
            setWs('captions')
            select([clips[0].id])
            seek(clips[0].start)
            continue
          }
          if (/\.svg$/i.test(file.name) || file.type === 'image/svg+xml')
            file = await rasterizeSVG(file, prefs.lang)
          const a = await probe(file, prefs.lang)
          if (!live.current) return
          if (id) {
            const old = p.assets.find((a) => a.id === id)!
            if (old.kind !== a.kind || old.duration > a.duration + 0.001 || (old.hasAudio && !a.hasAudio))
              throw Error(
                t(
                  'El medio debe ser del mismo tipo y cubrir toda la duración.',
                  'The source must match the original type and cover its duration.',
                ),
              )
            a.id = id
          }
          additions.push(a)
          blobs.set(a.id, file)
          if (id) break
        } catch (e) {
          errors.push(file.name + ' · ' + String(e))
        }
      }
      if (additions.length) {
        addFiles(blobs)
        edit(t('Importar medios', 'Import media'), (_, p) => {
          if (id) p.assets = p.assets.map((a) => (a.id === id ? additions[0] : a))
          else p.assets.push(...additions)
        })
        if (ws !== 'edit' && ws !== 'media') setWs('edit')
      }
      if (errors.length) notify(errors.join(' · ').slice(0, 420))
    } finally {
      setBusy('')
    }
  }
  async function still() {
    pause()
    setBusy(t('Componiendo imagen…', 'Composing frame…'))
    try {
      const file = await freeze(p, s, files, frame)
      const asset = await probe(file, prefs.lang)
      const track = makeTrack('image', t('Congelado', 'Still'))
      const c = makeClip('image', file.name, frame, s.fps * 2, asset.id)
      track.clips.push(c)
      addFiles(new Map([[asset.id, file]]))
      edit(t('Congelar imagen', 'Freeze frame'), (s, p) => {
        p.assets.push(asset)
        s.tracks.unshift(track)
      })
      select([c.id])
    } catch (e) {
      notify(String(e))
    } finally {
      setBusy('')
    }
  }
  function proxy(id: string, b: Blob | null, width: number, height: number) {
    if (b) addFiles(new Map([[id + ':proxy', b]]))
    else {
      const next = new Map(files)
      next.delete(id + ':proxy')
      addFiles(next, true)
    }
    edit('Proxy', (_, p) => {
      const a = p.assets.find((a) => a.id === id)
      if (a) a.proxy = b ? { width, height, size: b.size } : undefined
    })
  }
  async function backup(full: boolean) {
    show('')
    setBusy(t('Preparando copia…', 'Preparing backup…'))
    try {
      download(await pack(p, files, full), p.name + (full ? '' : '-lite') + '.motionstudio')
    } catch (e) {
      notify(String(e).slice(0, 300))
    } finally {
      setBusy('')
    }
  }
  const dialog = (name: string) => {
    pause()
    if (name === 'deliver') enableJobs(true)
    if (name === 'versions')
      void db.history.where({ project: p.id }).reverse().sortBy('date').then(setVersions)
    show(name)
  }
  const close = () => show('')
  const travel = (redo = false) => {
    pause()
    select([])
    undo(redo)
  }
  const goHome = async () => {
    pause()
    if ((await save()) || confirm(t('Hay cambios sin guardar. ¿Salir?', 'Unsaved changes. Leave?'))) leave()
  }
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (
        document.querySelector('dialog[open]') ||
        target.closest('input,textarea,select,[contenteditable=true]') ||
        busy
      )
        return
      const cmd = e.metaKey || e.ctrlKey,
        k = e.key.toLowerCase()
      if (cmd && k === 's') void save(true)
      else if (cmd && k === 'z') travel(e.shiftKey)
      else if (cmd && k === 'y') travel(true)
      else if (k === ' ') void toggle()
      else if (k === 'arrowleft' || k === 'arrowright') seek(frame + (k === 'arrowleft' ? -1 : 1))
      else if (k === 'home') seek(0)
      else if (k === 'end') seek(Math.max(0, lengthOf(s) - 1))
      else if (k === 'escape') {
        select([])
        expand(false)
        pause()
      } else if (k === '?') dialog('shortcuts')
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  })
  const u: EditorProps = {
    p,
    s,
    files,
    lang: prefs.lang,
    t,
    ws,
    setWs,
    ids,
    select,
    clip,
    edit,
    change,
    insert,
    notify,
    canvas,
    ...player,
  }
  const work: [Workspace, string, typeof Boxes][] = [
    ['media', t('Medios', 'Media'), Film],
    ['edit', t('Edición', 'Edit'), Scissors],
    ['composite', t('Composición', 'Composite'), Layers],
    ['motion', 'Motion', Boxes],
    ['color', 'Color', Palette],
    ['audio', 'Audio', Music2],
    ['captions', t('Subtítulos', 'Captions'), Subtitles],
  ]
  const name = {
    dirty: t('Cambios', 'Changed'),
    saved: t('Guardado', 'Saved'),
    saving: t('Guardando', 'Saving'),
    error: t('Error al guardar', 'Save failed'),
  }[status]
  const [width, setWidth] = useState(innerWidth)
  useEffect(() => {
    const update = () => setWidth(innerWidth)
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])
  const size = (side: 'left' | 'right' | 'bottom', e: PointerEvent) => {
    e.preventDefault()
    const move = (m: globalThis.PointerEvent) =>
      apply({
        [side]:
          side === 'bottom'
            ? clamp(innerHeight - m.clientY, 175, innerHeight - 305)
            : side === 'left'
              ? clamp(m.clientX, 220, 480)
              : clamp(innerWidth - m.clientX, 240, 470),
      })
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', () => window.removeEventListener('pointermove', move), {
      once: true,
    })
  }
  const L =
    left || big
      ? 0
      : Math.min(
          width * 0.28,
          ws === 'audio' ? prefs.left + 90 : ws === 'media' ? prefs.left + 58 : prefs.left,
        )
  const R = right || big ? 0 : Math.min(width * 0.3, prefs.right)
  const icon = (title: string, Icon: typeof Plus, fn: () => void, disabled = false, id?: string) => (
    <button
      data-testid={id}
      title={title}
      aria-label={title}
      className="icon"
      onClick={fn}
      disabled={disabled}
    >
      <Icon />
    </button>
  )
  function activate(id: string) {
    edit(t('Cambiar secuencia', 'Switch sequence'), (_, p) => {
      p.active = id
    })
    select([])
    seek(0)
  }
  return (
    <main
      className="editor"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        if (e.dataTransfer.files.length) void ingest([...e.dataTransfer.files])
      }}
      style={{
        gridTemplateRows:
          '50px 39px minmax(185px,1fr) ' +
          (big ? '0px 0px' : '5px clamp(168px,' + prefs.bottom + 'px,calc(100vh - 306px))'),
      }}
    >
      <header className="topbar row">
        <button className="wordmark" data-testid="home" title={t('Proyectos', 'Projects')} onClick={goHome}>
          <img src="./logo.svg" alt="Motion Studio" />
          <strong>Motion Studio</strong>
        </button>
        <i className="divider" />
        <button className="projectName" data-testid="project-menu" onClick={() => dialog('project')}>
          <span>{p.name}</span>
          <ChevronDown />
        </button>
        <small className={'saveState ' + status} data-testid="status">
          {name}
        </small>
        {icon(t('Guardar versión', 'Save version') + ' ⌘/Ctrl S', Save, () => void save(true), false, 'save')}
        {icon(t('Deshacer', 'Undo'), Undo2, () => travel(), !past.length, 'undo')}
        {icon(t('Rehacer', 'Redo'), Redo2, () => travel(true), !future.length)}
        <i className="spacer" />
        {icon(t('Historial', 'History'), History, () => dialog('versions'))}
        {icon(t('Atajos', 'Shortcuts'), Keyboard, () => dialog('shortcuts'))}
        {icon(t('Preferencias', 'Preferences'), Settings, () => {
          pause()
          settings()
        })}
        <button onClick={() => pick()} data-testid="import">
          <Upload />
          {t('Importar', 'Import')}
        </button>
        <button onClick={() => dialog('deliver')} data-testid="export" className="primary">
          <Download />
          {t('Exportar', 'Export')}
        </button>
      </header>
      <nav className="workspaces row">
        {icon(t('Panel de medios', 'Media panel'), PanelLeft, () => hideLeft(!left))}
        {work.map(([key, label, Icon]) => (
          <button
            key={key}
            data-testid={'ws-' + key}
            className={ws === key ? 'active' : ''}
            title={label}
            onClick={() => {
              setWs(key)
              hideLeft(false)
              expand(false)
            }}
          >
            <Icon />
            <span>{label}</span>
          </button>
        ))}
        <button onClick={() => dialog('tools')} title="Media Tools">
          <SlidersHorizontal />
          <span>Media Tools</span>
        </button>
        <i className="spacer" />
        <button onClick={() => insert('text')} title={t('Nuevo título', 'New title')} data-testid="add-title">
          <Type /> +
        </button>
        <select title={t('Secuencia', 'Sequence')} value={s.id} onChange={(e) => activate(e.target.value)}>
          {p.sequences.map((seq) => (
            <option value={seq.id} key={seq.id}>
              {seq.name}
            </option>
          ))}
        </select>
        {icon(t('Nueva secuencia', 'New sequence'), Plus, () => dialog('sequence'))}
        {icon('Inspector', PanelRight, () => hideRight(!right))}
      </nav>
      <div
        className="deck"
        style={{
          gridTemplateColumns: L + 'px ' + (L ? 5 : 0) + 'px minmax(0,1fr) ' + (R ? 5 : 0) + 'px ' + R + 'px',
        }}
      >
        <aside hidden={!L}>
          {ws === 'audio' ? (
            <Mixer {...u} meters={player.meters} />
          ) : (
            <Library {...u} pick={pick} ingest={ingest} />
          )}
        </aside>
        <i className="splitter" onPointerDown={(e) => size('left', e)} />
        <Monitor
          {...u}
          setCanvas={setCanvas}
          volume={player.volume}
          setVolume={player.setVolume}
          big={big}
          expand={() => expand(!big)}
        />
        <i className="splitter" onPointerDown={(e) => size('right', e)} />
        <aside hidden={!R}>
          <Inspector {...u} />
        </aside>
      </div>
      <i className="splitter bottom" onPointerDown={(e) => size('bottom', e)} />
      <div className="timelineBox" style={{ visibility: big ? 'hidden' : 'visible' }}>
        <Timeline key={s.id} {...u} />
      </div>
      <input
        data-testid="media-input"
        type="file"
        multiple
        ref={input}
        hidden
        accept="audio/*,video/*,image/*,.srt,.vtt,.mkv,.mov,.m4a,.avi"
        onChange={(e) => {
          void ingest([...(e.target.files ?? [])])
          e.target.value = ''
        }}
      />
      {busy && <div className="loading">{busy}</div>}
      <Suspense fallback={<div className="loading">Motion Studio</div>}>
        {jobs && (
          <Modal wide show={modal === 'deliver'} close={close}>
            <Deliver {...u} visible={modal === 'deliver'} close={close} />
          </Modal>
        )}
        {modal === 'tools' && (
          <Modal wide close={close}>
            <Tools p={p} files={files} close={close} proxy={proxy} t={t} />
          </Modal>
        )}
      </Suspense>
      {modal === 'project' && (
        <Modal title={t('Proyecto', 'Project')} close={close}>
          <div className="stack content">
            <label>
              {t('Proyecto', 'Project')}
              <input
                value={p.name}
                onChange={(e) =>
                  edit(
                    t('Renombrar', 'Rename'),
                    (_, p) => {
                      p.name = e.target.value
                    },
                    'project',
                  )
                }
              />
            </label>
            <label>
              {t('Secuencia', 'Sequence')}
              <input
                value={s.name}
                onChange={(e) =>
                  edit(
                    t('Renombrar', 'Rename'),
                    (s) => {
                      s.name = e.target.value
                    },
                    'seq',
                  )
                }
              />
            </label>
            <label>
              {t('Fondo', 'Background')}
              <input
                type="color"
                value={s.background}
                onChange={(e) =>
                  edit(
                    'Color',
                    (s) => {
                      s.background = e.target.value
                    },
                    'bg',
                  )
                }
              />
            </label>
            <button
              disabled={frame >= lengthOf(s)}
              onClick={() => {
                close()
                void still()
              }}
            >
              <Film />
              {t('Congelar composición · 2 s', 'Freeze composition · 2 s')}
            </button>
            <button onClick={() => void goHome()}>
              <FolderOpen />
              {t('Volver a proyectos', 'Back to projects')}
            </button>
            <button className="primary" data-testid="full-backup" onClick={() => void backup(true)}>
              <Archive />
              {t('Descargar proyecto completo', 'Download full project')}
            </button>
            <button onClick={() => void backup(false)}>
              <HardDrive />
              {t('Proyecto ligero sin originales', 'Light project without source files')}
            </button>
            <small>
              {t(
                'El navegador puede borrar los datos locales. Guarda una copia completa en otro dispositivo.',
                'Your browser can clear local data. Keep a full backup on another device.',
              )}
            </small>
            {clip?.kind === 'video' &&
              p.assets.find((a) => a.id === clip.assetId)?.hasAudio &&
              !trackOf(s, clip.id)?.locked && (
                <button
                  onClick={() => {
                    edit(t('Separar audio', 'Detach audio'), (s) => {
                      const c = clipOf(s, clip.id)!,
                        tr = makeTrack('audio', 'A · ' + clip.name),
                        group = uid()
                      tr.clips.push({ ...structuredClone(c), id: uid(), kind: 'audio', group })
                      c.audio.mute = true
                      c.group = group
                      s.tracks.push(tr)
                    })
                    close()
                  }}
                >
                  <AudioLines />
                  {t('Separar audio del clip', 'Detach clip audio')}
                </button>
              )}
          </div>
        </Modal>
      )}
      {modal === 'sequence' && (
        <Modal title={t('Nueva secuencia', 'New sequence')} close={close}>
          <form
            className="stack content"
            onSubmit={(e) => {
              e.preventDefault()
              const data = new FormData(e.currentTarget)
              const next = makeSequence(
                String(data.get('name')),
                +data.get('width')!,
                +data.get('height')!,
                +data.get('fps')!,
              )
              if (next.width * next.height > 8294400) return alert('Max. 8 294 400 px')
              edit(t('Secuencia', 'Sequence'), (_, p) => {
                p.sequences.push(next)
                p.active = next.id
              })
              select([])
              seek(0)
              close()
            }}
          >
            <input
              name="name"
              required
              defaultValue={t('Secuencia ', 'Sequence ') + (p.sequences.length + 1)}
            />
            {(['width', 'height', 'fps'] as const).map((key, i) => (
              <label key={key}>
                {[t('Ancho', 'Width'), t('Alto', 'Height'), 'FPS'][i]}
                <input
                  name={key}
                  required
                  type="number"
                  min={i === 2 ? 1 : 16}
                  max={i === 2 ? 120 : 4096}
                  step={i === 2 ? 1 : 2}
                  defaultValue={s[key]}
                />
              </label>
            ))}
            <button className="primary">
              <Clapperboard />
              {t('Crear', 'Create')}
            </button>
          </form>
        </Modal>
      )}
      {modal === 'versions' && (
        <Modal close={close} title={t('Versiones e historial', 'Versions & history')}>
          <div className="content stack">
            {versions.map((v) => (
              <button
                key={v.key}
                onClick={() => {
                  edit(t('Restaurar', 'Restore'), (_, p) => Object.assign(p, structuredClone(v.snapshot)))
                  seek(0)
                  select([])
                  close()
                }}
              >
                {t('Restaurar', 'Restore')} · {v.label} · {new Date(v.date).toLocaleString()}
              </button>
            ))}
            <hr />
            {past
              .slice()
              .reverse()
              .map((x, i) => (
                <small key={i}>{x.label}</small>
              ))}
          </div>
        </Modal>
      )}
      {modal === 'shortcuts' && (
        <Modal close={close} title={t('Atajos', 'Shortcuts')}>
          <div className="stack content">
            {[
              'Space · Play / Pause',
              '← → · ±1 frame',
              'Home / End · ' + t('Inicio / Fin', 'Start / End'),
              '↑ ↓ · ' + t('Cortes', 'Cuts'),
              'V / B · ' + t('Selección / Cuchilla', 'Select / Blade'),
              'I / O · ' + t('Entrada / Salida en origen', 'Source In / Out'),
              'M / S · ' + t('Marcador / Imán', 'Marker / Snap'),
              ', / . · ' + t('Intercambiar clips', 'Swap clips'),
              '+ / − · Zoom',
              'Shift Delete · Ripple',
              'Ctrl / ⌘ + K · ' + t('Dividir', 'Split'),
              'Ctrl / ⌘ + S · ' + t('Guardar', 'Save'),
              'Ctrl / ⌘ + Z / ⇧ Z · ' + t('Deshacer / Rehacer', 'Undo / Redo'),
              'Ctrl / ⌘ + C / V / D · ' + t('Copiar / Pegar / Duplicar', 'Copy / Paste / Duplicate'),
              'Ctrl / ⌘ + G / ⇧ G · ' + t('Agrupar / Separar', 'Group / Ungroup'),
            ].map((x) => (
              <span key={x}>{x}</span>
            ))}
          </div>
        </Modal>
      )}
    </main>
  )
}
