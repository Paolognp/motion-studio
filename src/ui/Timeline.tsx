import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as Pointer,
  type CSSProperties,
} from 'react'
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  ChevronDown,
  Columns2,
  CopyPlus,
  Ellipsis,
  Eye,
  EyeOff,
  Flag,
  FoldHorizontal,
  Link2,
  Lock,
  LockOpen,
  Magnet,
  Maximize,
  Minus,
  MousePointer2,
  MoveHorizontal,
  Plus,
  Scissors,
  SquareSplitHorizontal,
  StepBack,
  StepForward,
  Trash2,
  UnfoldHorizontal,
  Unlink,
  Volume2,
  VolumeX,
} from 'lucide-react'
import type { EditorProps } from '../app/types'
import {
  clamp,
  end,
  lengthOf,
  tc,
  trackOf,
  type Clip,
  type Track,
  type Marker,
  type Sequence,
} from '../core/model'
import {
  applyGesture,
  compatible,
  copyClips,
  expandGroups,
  group,
  paste,
  razor,
  remove,
  reorder,
  snapDelta,
  snapPoints,
  type EditGesture,
  type EditMode,
} from '../core/timeline'
import { Wave } from './TimelineWave'
import { NewTrack, TrackSettings, MarkerEditor, newMarker, trackIcon } from './TimelineDetails'
import './timeline.css'
const head = 146,
  ruler = 27
type Tool = EditMode | 'blade'
type Panel = { type: 'add' } | { type: 'marker'; marker: Marker } | { type: 'track'; id: string }
type Ghost = { seq: Sequence; ok: boolean; label: string; at: number }
const ordered = (t: Track) => [...t.clips].sort((a, b) => a.start - b.start)
const nextInterval = (fps: number, px: number) => {
  const steps = [1, 2, 5, 10, 15].filter((f) => f < fps)
  steps.push(
    ...[1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 14400, 28800, 86400].map(
      (v) => v * fps,
    ),
  )
  return steps.find((v) => v * px >= 90) ?? steps[steps.length - 1]
}
export function Timeline(ed: EditorProps) {
  const { t, p, s, ids, frame, pause, playing, seek, select, insert, edit, notify } = ed
  const { fps } = s
  const total = lengthOf(s)
  const scroll = useRef<HTMLDivElement>(null)
  const [tool, setTool] = useState<Tool>('move')
  const [snap, setSnap] = useState(true)
  const [zoom, setZoom] = useState<number | null>(null)
  const [port, setPort] = useState({ x: 0, y: 0, w: 800, h: 300 })
  const [panel, setPanel] = useState<Panel>()
  const [ghost, setGhost] = useState<Ghost>()
  const [drop, setDrop] = useState<{ id: string; at: number }>()
  const clipboard = useRef<ReturnType<typeof copyClips>>([])
  const drag = useRef<(() => void) | undefined>(undefined)
  const anchor = useRef<number | null>(null)
  const lastFrame = useRef(frame)
  const minZoom = Math.min(0.05, (port.w - 25) / Math.max(total, fps * 30))
  const fitted = Math.max(0.01, (port.w - 30) / Math.max(total, fps * 6))
  const px = clamp(zoom ?? fitted, Math.max(0.00001, minZoom), Math.min(28, 14000000 / Math.max(total, 1)))
  const seq = ghost?.seq ?? s
  const size = Math.max(
    port.w,
    Math.ceil(Math.max(total, lengthOf(seq), frame) * px + Math.max(40, Math.round(port.w / 5))),
  )
  const right = port.x + port.w
  const interval = nextInterval(fps, px)
  const ticks: number[] = []
  for (let f = Math.floor(port.x / px / interval) * interval; f < right / px; f += interval) ticks.push(f)
  const menuTrack = panel?.type === 'track' && s.tracks.find((tr) => tr.id === panel.id)
  const close = () => setPanel(undefined)
  const allClips = s.tracks.flatMap((tr) => tr.clips)
  const current = allClips.filter((c) => ids.includes(c.id))
  const selected = expandGroups(
    s,
    current.map((c) => c.id),
  )
  const locked = selected.some((id) => trackOf(s, id)?.locked)
  const grouped = current.some((c) => c.group)
  const canSplit = s.tracks.some(
    (tr) =>
      !tr.locked &&
      tr.clips.some((c) => (!ids.length || ids.includes(c.id)) && c.start < frame && end(c) > frame),
  )
  const tools: [Tool, typeof MousePointer2, string][] = [
    ['move', MousePointer2, t('Seleccionar y mover · V', 'Select and move · V')],
    ['blade', Scissors, t('Cuchilla · B', 'Blade · B')],
    ['trim', Columns2, t('Recortar borde cercano · T', 'Trim nearest edge · T')],
    ['ripple', FoldHorizontal, t('Recorte con desplazamiento · R', 'Ripple edit · R')],
    ['roll', SquareSplitHorizontal, t('Desplazar corte adyacente', 'Roll edit')],
    ['slip', UnfoldHorizontal, t('Desplazar contenido · Slip', 'Slip source')],
    ['slide', MoveHorizontal, t('Deslizar entre clips · Slide', 'Slide between clips')],
  ]
  function measure() {
    const el = scroll.current
    if (!el) return
    const v = {
      x: el.scrollLeft,
      y: el.scrollTop,
      w: Math.max(100, el.clientWidth - head),
      h: el.clientHeight,
    }
    setPort((old) => (old.x === v.x && old.y === v.y && old.w === v.w && old.h === v.h ? old : v))
  }
  useLayoutEffect(() => {
    const el = scroll.current!
    measure()
    const resize = new ResizeObserver(measure)
    resize.observe(el)
    return () => {
      resize.disconnect()
      drag.current?.()
    }
  }, [])
  useLayoutEffect(() => {
    const el = scroll.current!
    el.scrollTop = 0
    el.scrollLeft = 0
    setZoom(null)
    setPanel(undefined)
    setGhost(undefined)
    clipboard.current = []
    drag.current?.()
    measure()
  }, [s.id])
  useLayoutEffect(() => {
    const el = scroll.current!
    if (anchor.current !== null) {
      el.scrollLeft = frame * px - anchor.current
      anchor.current = null
      measure()
    }
    if (frame === lastFrame.current || drag.current) return
    lastFrame.current = frame
    if (frame * px < el.scrollLeft || frame * px > el.scrollLeft + port.w - 4) {
      el.scrollLeft = Math.max(0, frame * px - port.w * (playing ? 0.12 : 0.48))
      measure()
    }
  }, [frame, px, port.w, playing])
  function zoomBy(factor: number) {
    const currentX = frame * px - port.x
    anchor.current = currentX < 0 || currentX > port.w ? port.w / 2 : currentX
    const next = clamp(px * factor, Math.max(0.00001, minZoom), Math.min(28, 14000000 / Math.max(total, 1)))
    setZoom(next)
    if (next === px) anchor.current = null
  }
  function fit() {
    anchor.current = null
    scroll.current!.scrollLeft = 0
    setZoom(null)
    measure()
  }
  function fail() {
    notify(
      t(
        'Revisa los límites de la fuente, las pistas y los cortes adyacentes.',
        'Check source bounds, tracks and adjacent edits.',
      ),
    )
  }
  function drawAt(clientX: number) {
    const el = scroll.current!
    return Math.max(0, Math.round((clientX - el.getBoundingClientRect().left - head + el.scrollLeft) / px))
  }
  function trackAction(tr: Track, label: string, fn: (d: Track) => void) {
    edit(label, (draft) => {
      const d = draft.tracks.find((d) => d.id === tr.id)
      if (d) fn(d)
    })
  }
  function erase(ripple: boolean) {
    if (!selected.length || locked) return
    edit(
      ripple ? t('Eliminar y cerrar hueco', 'Ripple delete') : t('Eliminar clips', 'Delete clips'),
      (d) => {
        remove(d, selected, ripple)
      },
    )
    select([])
  }
  function groupSelection(link: boolean) {
    if (locked || selected.length < (link ? 2 : 1)) return
    edit(link ? t('Vincular', 'Link') : t('Desvincular', 'Unlink'), (d) => {
      group(d, selected, link)
    })
  }
  function addMarker() {
    pause()
    const marker = newMarker(frame, t, s.markers.length)
    edit(t('Añadir marcador', 'Add marker'), (d) => d.markers.push(marker))
  }
  function cut(at: number, which: string[]) {
    pause()
    if (
      !allClips.some(
        (c) =>
          (!which.length || which.includes(c.id)) && c.start < at && at < end(c) && !trackOf(s, c.id)?.locked,
      )
    ) {
      fail()
      return
    }
    let split: string[] = []
    edit(t('Dividir clips', 'Split clips'), (d) => {
      split = razor(d, which, at)
    })
    if (split.length) select(split)
  }
  function pasteCopies(duplicate: boolean) {
    const copies = duplicate ? copyClips(s, selected) : clipboard.current
    if (!copies.length) return
    if (
      copies.some(
        (x) =>
          !s.tracks.find((t) => t.id === x.track && !t.locked) ||
          (x.clip.assetId && !p.assets.some((a) => a.id === x.clip.assetId)),
      )
    ) {
      fail()
      return
    }
    const target = duplicate ? Math.max(...copies.map((x) => end(x.clip))) : frame
    let made: string[] = []
    edit(duplicate ? t('Duplicar', 'Duplicate') : t('Pegar', 'Paste'), (d) => {
      made = paste(d, copies, target)
    })
    if (made.length) {
      select(made)
      seek(target)
    }
  }
  function exchange(direction: -1 | 1) {
    if (locked || selected.length !== 1) return
    const track = trackOf(s, selected[0])
    if (!track) return
    const copy = structuredClone(track)
    if (!reorder(copy, selected[0], direction)) {
      notify(
        t(
          'Elige un clip con vecino sin solape ni vínculo.',
          'Choose a clip with an unlinked, non-overlapping neighbor.',
        ),
      )
      return
    }
    edit(t('Reordenar clips', 'Reorder clips'), (d) => {
      d.tracks[d.tracks.findIndex((tr) => tr.id === copy.id)] = copy
    })
    seek(copy.clips.find((c) => c.id === selected[0])!.start)
  }
  function jump(direction: number) {
    const cuts = [0, total, ...allClips.flatMap((c) => [c.start, end(c)])]
    pause()
    if (direction < 0) seek(Math.max(0, ...cuts.filter((f) => f < frame)))
    else seek(Math.min(total, ...cuts.filter((f) => f > frame)))
  }
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && drag.current) {
        drag.current()
        return
      }
      if (
        e.defaultPrevented ||
        e.altKey ||
        panel ||
        document.querySelector('.editor>.loading, dialog[open], [role=dialog]:not([hidden])') ||
        (e.target instanceof HTMLElement && e.target.closest('input,select,textarea,[contenteditable=true]'))
      )
        return
      const cmd = e.metaKey || e.ctrlKey
      const key = e.key.toLowerCase()
      let act: (() => void) | undefined
      if (cmd) {
        if (key === 'k') act = () => cut(frame, selected)
        if (key === 'c' && selected.length)
          act = () => {
            clipboard.current = copyClips(s, selected)
          }
        if (key === 'v' && clipboard.current.length) act = () => pasteCopies(false)
        if (key === 'd') act = () => pasteCopies(true)
        if (key === 'g') act = () => groupSelection(!e.shiftKey)
        if (key === 'a')
          act = () => select(s.tracks.filter((tr) => !tr.locked).flatMap((tr) => tr.clips.map((c) => c.id)))
      } else {
        if (key === 'v') act = () => setTool('move')
        if (key === 'b') act = () => setTool('blade')
        if (key === 't') act = () => setTool('trim')
        if (key === 'r') act = () => setTool('ripple')
        if (key === 's') act = () => setSnap((x) => !x)
        if (key === 'm') act = addMarker
        if (key === 'delete' || key === 'backspace') act = () => erase(e.shiftKey)
        if (key === ',') act = () => exchange(-1)
        if (key === '.') act = () => exchange(1)
        if (key === 'arrowup') act = () => jump(-1)
        if (key === 'arrowdown') act = () => jump(1)
        if (key === '+' || key === '=') act = () => zoomBy(1.4)
        if (key === '-') act = () => zoomBy(1 / 1.4)
        if (key === '\\') act = fit
      }
      if (act) {
        e.preventDefault()
        if (!e.repeat || ['=', '+', '-', 'arrowup', 'arrowdown'].includes(key)) act()
      }
    }
    const wheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        zoomBy(e.deltaY < 0 ? 1.16 : 1 / 1.16)
      }
    }
    const el = scroll.current!
    window.addEventListener('keydown', handler)
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      window.removeEventListener('keydown', handler)
      el.removeEventListener('wheel', wheel)
    }
  })
  function interact(start: Pointer, move: (e: PointerEvent) => void, release: (e: PointerEvent) => void) {
    drag.current?.()
    start.preventDefault()
    const token = start.pointerId
    const cancel = () => {
      window.removeEventListener('pointermove', onmove)
      window.removeEventListener('pointerup', onup)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('blur', cancel)
      drag.current = undefined
      setGhost(undefined)
    }
    const onmove = (e: PointerEvent) => {
      if (e.pointerId === token) move(e)
    }
    const onup = (e: PointerEvent) => {
      if (e.pointerId === token) {
        cancel()
        release(e)
      }
    }
    drag.current = cancel
    window.addEventListener('pointermove', onmove)
    window.addEventListener('pointerup', onup)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('blur', cancel)
  }
  function scrub(e: Pointer) {
    if (e.button !== 0) return
    e.stopPropagation()
    pause()
    const step = (clientX: number) => seek(clamp(drawAt(clientX), 0, total))
    step(e.clientX)
    interact(
      e,
      (v) => step(v.clientX),
      (v) => step(v.clientX),
    )
  }
  function dragClip(e: Pointer, c: Clip, tr: Track) {
    if (e.button !== 0) return
    e.stopPropagation()
    if (tr.locked) {
      notify(t('La pista está bloqueada.', 'Track is locked.'))
      return
    }
    pause()
    const set = expandGroups(s, [c.id])
    const explicit = e.shiftKey || e.ctrlKey || e.metaKey
    const idList = explicit
      ? selected.includes(c.id)
        ? selected.filter((id) => !set.includes(id))
        : [...set, ...selected]
      : selected.includes(c.id)
        ? [c.id, ...selected.filter((id) => id !== c.id)]
        : set
    const hit = drawAt(e.clientX)
    if (tool === 'blade') {
      cut(hit, set)
      seek(hit)
      return
    }
    select(idList)
    if (explicit || idList.some((id) => trackOf(s, id)?.locked)) return
    const handle = (e.target as HTMLElement).closest<HTMLElement>('[data-edge]')?.dataset.edge
    const edge =
      handle === 'left' || handle === 'right' ? handle : hit - c.start < c.duration / 2 ? 'left' : 'right'
    const mode = tool === 'move' && handle ? 'trim' : tool
    const points = snapPoints(s, idList, frame)
    const edges =
      mode === 'move'
        ? allClips.filter((c) => idList.includes(c.id)).flatMap((c) => [c.start, end(c)])
        : mode === 'slide'
          ? [c.start, end(c)]
          : [edge === 'left' ? c.start : end(c)]
    const originalX = e.clientX,
      originalY = e.clientY,
      originalScroll = scroll.current!.scrollLeft
    const label = tools.find(([id]) => id === mode)?.[2].split(' · ')[0] ?? ''
    let didDrag = false,
      last: EditGesture | undefined,
      ok = false
    const step = (v: PointerEvent) => {
      if (!didDrag && Math.hypot(v.clientX - originalX, v.clientY - originalY) < 3) return
      didDrag = true
      const el = scroll.current!
      const bounds = el.getBoundingClientRect()
      if (v.clientX > bounds.right - 14) el.scrollLeft += 20
      if (v.clientX < bounds.left + head + 8) el.scrollLeft -= 20
      let delta = Math.round((v.clientX - originalX + el.scrollLeft - originalScroll) / px)
      if (snap && !v.altKey && mode !== 'slip')
        delta = snapDelta(edges, delta, points, Math.max(0, Math.round(6 / px)))
      if (mode === 'move') delta = Math.max(delta, -Math.min(...edges))
      const to =
        mode === 'move'
          ? document.elementFromPoint(v.clientX, v.clientY)?.closest<HTMLElement>('[data-track]')?.dataset
              .track
          : undefined
      if (last && last.delta === delta && last.to === to) return
      last = { mode, id: c.id, ids: idList, delta, edge, to }
      const draft = structuredClone(s)
      ok = applyGesture(draft, p.assets, last)
      const at = mode === 'move' || mode === 'slide' ? c.start + delta : edges[0] + delta
      setGhost({
        seq: draft,
        ok,
        label: (delta >= 0 ? '+' : '−') + tc(Math.abs(delta), fps),
        at: Math.max(0, at),
      })
    }
    interact(e, step, (v) => {
      if (!didDrag && Math.hypot(v.clientX - originalX, v.clientY - originalY) >= 3) {
        step(v)
        setGhost(undefined)
      }
      if (!didDrag) {
        select(set)
        if (frame < c.start || frame >= end(c)) seek(clamp(hit, c.start, end(c) - 1))
        return
      }
      if (!last) return
      const op = last
      if (!ok) {
        if (op.delta || (op.to && op.to !== tr.id)) fail()
        return
      }
      edit(label, (d) => {
        applyGesture(d, p.assets, op)
      })
    })
  }
  function clipBox(c: Clip, tr: Track) {
    const asset = p.assets.find((a) => a.id === c.assetId)
    const isSelected = ids.includes(c.id)
    const width = Math.max(2, c.duration * px)
    const title =
      c.name + ' · ' + tc(c.start, fps) + ' → ' + tc(end(c), fps) + ' (' + tc(c.duration, fps) + ')'
    const thumb = asset?.thumb && width > 92 && !asset.wave?.length && c.kind !== 'audio'
    const showAudio = !!asset?.wave?.length && (c.kind === 'audio' || c.kind === 'video')
    const Icon = trackIcon[c.kind]
    const offset = Math.max(0, port.x - c.start * px)
    const hasVideo = asset?.thumb && width > 125 && c.kind === 'video'
    return (
      <div
        key={c.id}
        className={[
          'tl-clip',
          'tl-' + c.kind,
          isSelected ? 'tl-selected' : '',
          tr.locked ? 'tl-locked' : '',
          c.audio.mute ? 'tl-mute' : '',
        ].join(' ')}
        data-clip={c.id}
        data-testid={'clip-' + c.name}
        tabIndex={tr.locked ? -1 : 0}
        aria-label={title}
        role="button"
        aria-pressed={isSelected}
        title={title}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !tr.locked) {
            select(expandGroups(s, [c.id]))
            seek(c.start)
          }
        }}
        onPointerDown={(e) => dragClip(e, c, tr)}
        style={{ left: c.start * px, width }}
      >
        {(thumb || hasVideo) && <img loading="lazy" alt="" draggable={false} src={asset?.thumb} />}
        {showAudio && <Wave c={c} fps={fps} px={px} asset={asset!} left={port.x} right={right} />}
        <div
          className="tl-clip-name"
          style={{ left: offset + (offset === 0 && (thumb || hasVideo) ? Math.min(72, tr.height) : 0) }}
        >
          {c.group ? <Link2 size={12} /> : <Icon size={12} />}
          <span>{c.kind === 'text' || c.kind === 'caption' ? c.text : c.name}</span>
          {c.speed !== 1 && <em>{c.speed}×</em>}
          {c.effects.some((f) => f.enabled) && <em>fx</em>}
          {width > 195 && <small>{tc(c.duration, fps).slice(c.duration >= fps * 3600 ? 0 : 3)}</small>}
        </div>
        {c.transition && <i className="tl-transition" style={{ width: c.transition.frames * px }} />}
        {c.out && <i className="tl-transition tl-end" style={{ width: c.out.frames * px }} />}
        {[...new Set(c.keys.map((k) => k.frame))]
          .filter((f) => f >= 0 && f < c.duration)
          .map((f) => (
            <i className="tl-key" key={f} style={{ left: f * px }} />
          ))}
        <i
          className="tl-edge"
          data-edge="left"
          data-testid="trim-left"
          title={t('Recortar inicio', 'Trim start')}
        />
        <i
          className="tl-edge"
          data-edge="right"
          data-testid="trim-right"
          title={t('Recortar final', 'Trim end')}
        />
      </div>
    )
  }
  const trackLabel = t('Ajustes de pista', 'Track settings')
  function header(tr: Track) {
    const LockIcon = tr.locked ? Lock : LockOpen
    const VisIcon = tr.hidden ? EyeOff : Eye
    const SoundIcon = tr.audio.mute ? VolumeX : Volume2
    const TrIcon = trackIcon[tr.kind]
    const settings = () => setPanel({ type: 'track', id: tr.id })
    const canAudio = ['audio', 'video'].includes(tr.kind) || tr.clips.some((c) => c.kind === 'video')
    return (
      <div className="tl-track-head">
        <button
          className="tl-track-label"
          title={trackLabel + ' · ' + tr.name}
          aria-label={trackLabel + ' · ' + tr.name}
          onClick={settings}
        >
          <TrIcon size={13} />
          <span>{tr.name}</span>
        </button>
        <div className="tl-track-actions">
          <button
            title={t('Bloquear pista', 'Lock track')}
            aria-pressed={tr.locked}
            onClick={() => trackAction(tr, t('Bloqueo', 'Lock'), (d) => (d.locked = !d.locked))}
          >
            <LockIcon />
          </button>
          {tr.kind !== 'audio' && (
            <button
              title={t('Ocultar imagen', 'Hide visuals')}
              aria-pressed={tr.hidden}
              onClick={() => trackAction(tr, t('Visibilidad', 'Visibility'), (d) => (d.hidden = !d.hidden))}
            >
              <VisIcon />
            </button>
          )}
          {canAudio && (
            <>
              <button
                title={t('Silenciar pista', 'Mute track')}
                aria-pressed={tr.audio.mute}
                onClick={() => trackAction(tr, t('Silenciar', 'Mute'), (d) => (d.audio.mute = !d.audio.mute))}
              >
                <SoundIcon />
              </button>
              <button
                title="Solo"
                aria-pressed={tr.solo}
                onClick={() => trackAction(tr, 'Solo', (d) => (d.solo = !d.solo))}
              >
                <b>S</b>
              </button>
            </>
          )}
          <button title={trackLabel} aria-label={trackLabel} onClick={settings}>
            <Ellipsis />
          </button>
        </div>
      </div>
    )
  }
  const markerAt = () =>
    setPanel({
      type: 'marker',
      marker: s.markers.find((m) => m.frame === frame) ?? newMarker(frame, t, s.markers.length),
    })
  function dropped(x: number) {
    const at = drawAt(x)
    if (!snap) return at
    return snapDelta([0], at, snapPoints(s, [], frame), Math.round(6 / px))
  }
  let y = ruler
  return (
    <section
      aria-label={t('Línea de tiempo', 'Timeline')}
      className="tl-root"
      data-testid="timeline"
      style={{ '--th': head + 'px', '--tr': ruler + 'px' } as CSSProperties}
    >
      <div className="tl-bar">
        <button
          data-testid="tl-track-add"
          title={t('Añadir pista', 'Add track')}
          className="tl-add"
          onClick={() => setPanel({ type: 'add' })}
        >
          <Plus />
          {t('Pista', 'Track')}
          <ChevronDown />
        </button>
        <span className="tl-divider" />
        {tools.map(([id, Icon, description]) => (
          <button
            key={id}
            data-testid={id === 'blade' ? 'tl-blade' : 'tl-tool-' + id}
            aria-label={description}
            title={description}
            aria-pressed={id === tool}
            onClick={() => setTool(id)}
          >
            <Icon />
          </button>
        ))}
        <span className="tl-divider" />
        <button
          data-testid="tl-snap"
          title={t('Ajuste magnético · S', 'Snapping · S')}
          aria-pressed={snap}
          onClick={() => setSnap(!snap)}
        >
          <Magnet />
        </button>
        <button
          data-testid="tl-split"
          className="tl-captioned"
          disabled={!canSplit || locked}
          title={t('Dividir en el cabezal · Ctrl/⌘ K', 'Split at playhead · Ctrl/⌘ K')}
          onClick={() => cut(frame, selected)}
        >
          <Scissors />
          <span>{t('Dividir', 'Split')}</span>
        </button>
        <button
          data-testid="tl-earlier"
          disabled={locked || selected.length !== 1}
          title={t('Intercambiar con anterior · ,', 'Swap with previous · ,')}
          onClick={() => exchange(-1)}
        >
          <ArrowLeft />
        </button>
        <button
          data-testid="tl-later"
          disabled={locked || selected.length !== 1}
          title={t('Intercambiar con siguiente · .', 'Swap with next · .')}
          onClick={() => exchange(1)}
        >
          <ArrowRight />
        </button>
        <button
          data-testid="tl-dupe"
          disabled={locked || !ids.length}
          title={t('Duplicar · Ctrl/⌘ D', 'Duplicate · Ctrl/⌘ D')}
          onClick={() => pasteCopies(true)}
        >
          <CopyPlus />
        </button>
        <button
          data-testid="tl-delete"
          disabled={locked || !ids.length}
          title={t('Eliminar · Supr', 'Delete · Del')}
          onClick={() => erase(false)}
        >
          <Trash2 />
        </button>
        <button
          data-testid="tl-ripple-delete"
          disabled={locked || !ids.length}
          title={t('Eliminar y cerrar hueco · Mayús Supr', 'Ripple delete · Shift Del')}
          onClick={() => erase(true)}
        >
          <FoldHorizontal />
        </button>
        <button
          disabled={locked || (!grouped && selected.length < 2)}
          title={
            grouped
              ? t('Desvincular · Ctrl/⌘ Mayús G', 'Unlink · Ctrl/⌘ Shift G')
              : t('Vincular · Ctrl/⌘ G', 'Link · Ctrl/⌘ G')
          }
          onClick={() => groupSelection(!grouped)}
        >
          {grouped ? <Unlink /> : <Link2 />}
        </button>
        <span className="tl-divider" />
        <button title={t('Añadir marcador · M', 'Add marker · M')} onClick={addMarker}>
          <BookmarkPlus />
        </button>
        <button title={t('Ver marcadores', 'Manage markers')} onClick={markerAt}>
          <Flag />
          {s.markers.length || null}
        </button>
        <span className="tl-flex" />
        <button title={t('Corte anterior · ↑', 'Previous edit · ↑')} onClick={() => jump(-1)}>
          <StepBack />
        </button>
        <button title={t('Corte siguiente · ↓', 'Next edit · ↓')} onClick={() => jump(1)}>
          <StepForward />
        </button>
        <span className="tl-divider" />
        <button
          data-testid="tl-zoom-out"
          title={t('Alejar · −', 'Zoom out · −')}
          onClick={() => zoomBy(1 / 1.4)}
        >
          <Minus />
        </button>
        <input
          type="range"
          min={Math.log(Math.max(0.00001, minZoom))}
          max={Math.log(Math.min(28, 14000000 / Math.max(total, 1)))}
          step="any"
          aria-label={t('Zoom temporal', 'Timeline zoom')}
          value={Math.log(px)}
          onChange={(e) => zoomBy(Math.exp(+e.target.value) / px)}
        />
        <button data-testid="tl-zoom-in" title={t('Acercar · +', 'Zoom in · +')} onClick={() => zoomBy(1.4)}>
          <Plus />
        </button>
        <button title={t('Ajustar secuencia · \\', 'Fit sequence · \\')} onClick={fit}>
          <Maximize />
        </button>
      </div>
      <div
        className={'tl-scroll tl-tool-' + tool}
        ref={scroll}
        onScroll={measure}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrop(undefined)
        }}
      >
        <div className="tl-canvas" style={{ width: size + head }}>
          <div className="tl-ruler-rail">
            <div className="tl-time">{tc(frame, fps)}</div>
            <div
              data-testid="ruler"
              className="tl-ruler"
              onPointerDown={scrub}
              style={{ backgroundSize: (interval * px) / 5 + 'px 5px' }}
            >
              {ticks.map((f) => (
                <span key={f} style={{ left: f * px }}>
                  {tc(f, fps).slice(f >= fps * 3600 ? 0 : 3)}
                </span>
              ))}
              {s.markers.map((m) => (
                <button
                  key={m.id}
                  style={{ left: m.frame * px, color: m.color }}
                  title={m.name + ' · ' + tc(m.frame, fps)}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={() => {
                    pause()
                    seek(m.frame)
                    setPanel({ type: 'marker', marker: m })
                  }}
                >
                  <Flag size={12} fill="currentColor" />
                </button>
              ))}
              <i className="tl-handle" style={{ left: frame * px }} />
            </div>
          </div>
          {seq.tracks.map((tr) => {
            const top = y
            y += tr.height
            const visible = y >= port.y && top <= port.y + port.h
            return (
              <div
                className={
                  'tl-row' + (tr.locked ? ' is-locked' : '') + (drop?.id === tr.id ? ' drop-active' : '')
                }
                data-testid={'track-' + tr.name}
                data-track={tr.id}
                key={tr.id}
                style={{ height: tr.height }}
              >
                {visible && (
                  <>
                    {header(tr)}
                    <div
                      className="tl-lane"
                      style={{ backgroundSize: interval * px + 'px 100%' }}
                      onPointerDown={(e) => {
                        if (e.button === 0) {
                          select([])
                          scrub(e)
                        }
                      }}
                      onDragOver={(e) => {
                        if (!tr.locked && e.dataTransfer.types.includes('asset')) {
                          e.preventDefault()
                          setDrop({ id: tr.id, at: dropped(e.clientX) })
                        }
                      }}
                      onDrop={(e) => {
                        setDrop(undefined)
                        const id = e.dataTransfer.getData('asset')
                        if (!id) return
                        e.preventDefault()
                        e.stopPropagation()
                        const asset = p.assets.find((a) => a.id === id)
                        if (!asset || tr.locked || !compatible(asset.kind, tr)) {
                          notify(
                            t(
                              'Elige una pista compatible y desbloqueada.',
                              'Choose a compatible unlocked track.',
                            ),
                          )
                          return
                        }
                        insert(asset.kind, asset.id, tr.id, dropped(e.clientX))
                      }}
                    >
                      {ordered(tr)
                        .filter((c) => c.start * px < right + 35 && end(c) * px >= port.x - 35)
                        .map((c) => clipBox(c, tr))}
                      {drop?.id === tr.id && <i className="tl-dropline" style={{ left: drop.at * px }} />}
                    </div>
                  </>
                )}
              </div>
            )
          })}
          <div className="tl-playhead" style={{ left: head + frame * px }} />
          {ghost && (
            <div
              className={'tl-ghost' + (ghost.ok ? '' : ' invalid')}
              style={{ left: head + ghost.at * px, top: port.y + ruler }}
            >
              <span>{ghost.label}</span>
            </div>
          )}
        </div>
      </div>
      {menuTrack && <TrackSettings ed={ed} tr={menuTrack} close={close} />}
      {panel?.type === 'add' && <NewTrack ed={ed} close={close} />}
      {panel?.type === 'marker' && <MarkerEditor ed={ed} item={panel.marker} close={close} />}
    </section>
  )
}
