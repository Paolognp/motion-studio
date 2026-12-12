import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Diamond,
  FlipHorizontal2,
  FlipVertical2,
  Lock,
  RotateCcw,
  Settings2,
  Trash2,
} from 'lucide-react'
import type { EditorProps } from '../app/types'
import {
  clamp,
  end,
  tc,
  trackOf,
  uid,
  type Clip,
  type Ease,
  type Effect,
  type Keyframe,
  type Transition,
} from '../core/model'
import { crossDissolve, retime, slip, sourceLength, trim } from '../core/timeline'
import { effects, makeEffect } from '../core/effects'
import { upsert, valueAt } from '../core/keys'
import { detectScenes, sceneFrameLimit, sceneMarkerLimit } from '../core/scenes'
import { Scopes } from './Scopes'
import './inspector.css'

type T = EditorProps['t']
type Choice = [string, string]
type Param = [string, string, number, number, number, number?]
const n = (v: number) => Number(v.toFixed(4))
function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  onCommit,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  onCommit: (v: number) => void
}) {
  const [draft, setDraft] = useState<string>()
  function commit() {
    if (draft?.trim() && Number.isFinite(Number(draft))) {
      const v = clamp(step >= 1 ? Math.round(+draft) : +draft, min, max)
      if (v !== n(value)) onCommit(v)
    }
    setDraft(undefined)
  }
  return (
    <input
      aria-label={label}
      title={label}
      type="number"
      min={min}
      max={max}
      step={step}
      value={draft ?? n(value)}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') setDraft(undefined)
      }}
    />
  )
}
function Section({ name, open = false, children }: { name: string; open?: boolean; children: ReactNode }) {
  const [visible, toggle] = useState(open)
  return (
    <details open={visible} onToggle={(event) => toggle(event.currentTarget.open)}>
      <summary>
        <ChevronDown size={14} />
        {name}
      </summary>
      {visible && <div className="mi-body">{children}</div>}
    </details>
  )
}

function choices(label: string, value: string, options: Choice[], set: (value: string) => void) {
  return (
    <label className="mi-select">
      <span>{label}</span>
      <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
        {options.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  )
}
function plain(
  label: string,
  value: number,
  min: number,
  max: number,
  set: (value: number) => void,
  step = 1,
) {
  return (
    <div className="mi-pair">
      <span>{label}</span>
      <NumberField label={label} {...{ value, min, max, step }} onCommit={set} />
    </div>
  )
}
function flag(label: string, checked: boolean, set: (value: boolean) => void) {
  return (
    <label className="mi-flag">
      <input type="checkbox" checked={checked} onChange={(e) => set(e.target.checked)} />
      {label}
    </label>
  )
}
function color(label: string, value: string, set: (s: string) => void) {
  return (
    <label className="mi-color">
      {label}
      <input
        type="color"
        value={/^#[0-9a-f]{6}/i.test(value) ? value.slice(0, 7) : '#111122'}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  )
}
function curves(t: T): Choice[] {
  return [
    ['linear', t('Lineal', 'Linear')],
    ['hold', t('Mantener', 'Hold')],
    ['in', t('Acelerar', 'Ease in')],
    ['out', t('Frenar', 'Ease out')],
    ['smooth', t('Suave', 'Ease in-out')],
  ]
}

export function SceneDetector({ clip, files, s, t, edit, notify, pause }: EditorProps) {
  const [threshold, setThreshold] = useState('0.24')
  const [status, setStatus] = useState<number | null>(null)
  const job = useRef<AbortController | null>(null)
  const file = clip?.assetId ? files.get(clip.assetId) : undefined
  const locked = clip && trackOf(s, clip.id)?.locked
  const currentSequence = useRef(s)
  currentSequence.current = s
  useEffect(() => {
    setStatus(null)
    return () => {
      job.current?.abort()
      job.current = null
    }
  }, [file, clip?.id, clip?.start, clip?.duration, clip?.offset, clip?.speed, s.id, s.fps, locked])
  if (!clip || clip.kind !== 'video') return null
  const allowed = clip.duration >= 2 && clip.duration <= sceneFrameLimit
  async function scan() {
    if (!clip || locked || !file || !allowed || job.current) return
    const controller = new AbortController()
    job.current = controller
    pause()
    setStatus(0)
    try {
      const hits = await detectScenes(file, clip, s.fps, +threshold, controller.signal, setStatus)
      controller.signal.throwIfAborted()
      if (job.current !== controller) return
      const existing = new Set(currentSequence.current.markers.map((m) => m.frame))
      const fresh = hits.filter((hit) => !existing.has(hit.frame))
      if (fresh.length)
        edit(t('Detectar escenas', 'Detect scenes'), (draft) => {
          const reserved = new Set(draft.markers.map((m) => m.frame))
          for (const hit of fresh) {
            if (reserved.has(hit.frame)) continue
            draft.markers.push({
              id: uid(),
              frame: hit.frame,
              color: '#f48e71',
              name: t('Escena', 'Scene') + ' · ' + hit.frame,
              category: t('Corte', 'Cut'),
              description:
                clip.name.slice(0, 160) +
                ' · ' +
                t('Cambio RGB', 'RGB change') +
                ' ' +
                (100 * hit.difference).toFixed(1) +
                '%',
            })
          }
        })
      notify(
        t('Cambios detectados', 'Changes detected') +
          ' ' +
          hits.length +
          ' · ' +
          t('Marcadores añadidos', 'Markers added') +
          ' ' +
          fresh.length,
      )
    } catch (error) {
      if (job.current !== controller) return
      if (controller.signal.aborted) notify(t('Análisis cancelado', 'Analysis cancelled'))
      else if (error instanceof RangeError)
        notify(
          t(
            'Reduce el tramo o sube el umbral. Máximo ',
            'Shorten the clip or increase the threshold. Maximum ',
          ) + sceneMarkerLimit,
        )
      else
        notify(
          t('No se pudo leer el video para analizar escenas.', 'Could not decode video for scene detection.'),
        )
    } finally {
      if (job.current === controller) {
        job.current = null
        setStatus(null)
      }
    }
  }
  return (
    <details>
      <summary>
        <ChevronDown size={13} />
        {t('Detección de escenas', 'Scene detection')}
      </summary>
      <div className="mi-body">
        <small>
          {t(
            'Compara el video original y añade marcadores en los cambios bruscos.',
            'Compare original frames and add markers at abrupt changes.',
          )}
        </small>
        {!file ? (
          <small>{t('Vuelve a vincular el medio.', 'Relink media first.')}</small>
        ) : !allowed ? (
          <small>
            {t('Analiza de 2 a ', 'Analyze 2 to ') +
              sceneFrameLimit +
              t(' cuadros por clip.', ' frames per clip.')}
          </small>
        ) : status === null ? (
          <>
            {choices(
              t('Umbral RGB', 'RGB threshold'),
              threshold,
              [
                ['0.12', '12 %'],
                ['0.24', '24 %'],
                ['0.4', '40 %'],
              ],
              setThreshold,
            )}
            <button data-testid="scan-scenes" onClick={() => void scan()}>
              {t('Detectar y marcar', 'Detect and mark')}
            </button>
          </>
        ) : (
          <>
            <progress
              aria-label={t('Cuadros analizados', 'Frames analyzed')}
              value={status}
              max={clip.duration}
              style={{ width: '100%' }}
            />
            <button data-testid="cancel-scenes" onClick={() => job.current?.abort()}>
              {t('Cancelar', 'Cancel')} · {status} / {clip.duration}
            </button>
          </>
        )}
      </div>
    </details>
  )
}

export function Inspector(props: EditorProps) {
  const { clip: c, t, ws, s } = props
  const [fxCopy, setCopy] = useState<Effect[]>()
  const [keyCopy, setKeyCopy] = useState<Keyframe>()
  const locked = c && trackOf(s, c.id)?.locked
  return (
    <div className="mi-panel">
      <div className="mi-head">
        <Settings2 size={15} />
        <strong>Inspector</strong>
        <span>{c?.name ?? s.name}</span>
        {locked && <Lock size={13} />}
      </div>
      {ws === 'color' && <Scopes t={t} canvas={props.canvas} />}
      {!c ? (
        <div className="mi-empty">
          <strong>
            {s.width} × {s.height} · {s.fps} fps
          </strong>
          <p>
            {t(
              'Selecciona un clip en la línea de tiempo para editarlo.',
              'Select a clip in the timeline to edit it.',
            )}
          </p>
        </div>
      ) : (
        <fieldset disabled={locked}>
          <Properties
            key={c.id + ws}
            {...props}
            c={c}
            fxCopy={fxCopy}
            setCopy={setCopy}
            keyCopy={keyCopy}
            setKeyCopy={setKeyCopy}
          />
        </fieldset>
      )}
    </div>
  )
}

function Properties(
  props: EditorProps & {
    c: Clip
    fxCopy?: Effect[]
    setCopy: (e: Effect[]) => void
    keyCopy?: Keyframe
    setKeyCopy: (k: Keyframe) => void
  },
) {
  const { c, s, p, t, lang, frame, ws, edit, change, notify, seek, fxCopy, setCopy, keyCopy, setKeyCopy } =
    props
  const visual = c.kind !== 'audio',
    title = c.kind === 'text' || c.kind === 'caption',
    graphic = c.kind === 'graphic'
  const media = c.kind === 'video' || c.kind === 'audio'
  const sound =
    c.kind === 'audio' || (c.kind === 'video' && p.assets.find((a) => a.id === c.assetId)?.hasAudio)
  const f = clamp(Math.round(frame - c.start), 0, c.duration - 1)
  const [property, pick] = useState(
    c.keys.find((k) => k.frame >= 0 && k.frame < c.duration)?.property ?? (visual ? 'scale' : 'volume'),
  )
  const [fxType, chooseFx] = useState(ws === 'color' ? 'exposure' : 'brightness')
  const [preset, setPreset] = useState('')
  const [presets, setPresets] = useState<string[]>(() => {
    try {
      return Object.keys(localStorage)
        .filter((k) => k.startsWith('motion.fx.'))
        .map((k) => k.slice(10))
    } catch {
      return []
    }
  })
  const labelEdit = t('Editar clip', 'Edit clip')
  const keyLabel = t('Fotograma clave', 'Keyframe')
  const fxLabel = t('Efectos', 'Effects')
  const invalid = () =>
    notify(
      t(
        'Revisa la duración, el material de origen y los clips adyacentes.',
        'Check duration, source bounds and adjacent clips.',
      ),
    )
  const params: Param[] = [
    ...(visual
      ? ([
          ['x', t('Posición X', 'Position X'), -s.width * 2, s.width * 2, 1],
          ['y', t('Posición Y', 'Position Y'), -s.height * 2, s.height * 2, 1],
          ['scale', t('Escala %', 'Scale %'), 0.1, 2500, 0.1, 100],
          ['scaleY', t('Altura %', 'Height %'), 0.1, 1000, 0.1, 100],
          ['rotation', t('Rotación °', 'Rotation °'), -1080, 1080, 0.1],
          ['opacity', t('Opacidad %', 'Opacity %'), 0, 100, 0.1, 100],
        ] as Param[])
      : []),
    ...(title || graphic ? ([['fontSize', t('Tamaño', 'Size'), 1, 4096, 1]] as Param[]) : []),
    ...(sound
      ? ([
          ['volume', t('Volumen %', 'Volume %'), 0, 400, 1, 100],
          ['pan', t('Panorámica', 'Pan'), -1, 1, 0.01],
        ] as Param[])
      : []),
    ...c.effects.map((e, i): Param => {
      const d = effects[e.type]
      return ['fx:' + e.id, i + 1 + '. ' + d[lang], d.min, d.max, d.step]
    }),
  ]
  function setValue(prop: string, value: number) {
    const merge = c.id + prop
    if (c.keys.some((k) => k.property === prop))
      change({ keys: upsert(c, prop, f, value) }, keyLabel, merge + f)
    else if (prop.startsWith('fx:'))
      change(
        { effects: c.effects.map((e) => (e.id === prop.slice(3) ? { ...e, value } : e)) },
        fxLabel,
        merge,
      )
    else if (prop === 'volume' || prop === 'pan')
      change({ audio: { ...c.audio, [prop]: value } }, 'Audio', merge)
    else change({ [prop]: value }, labelEdit, merge)
  }
  function param(prop: string) {
    const item = params.find(([id]) => id === prop)
    if (!item) return null
    const [, label, min, max, step, mul = 1] = item
    const v = valueAt(c, prop, f)
    const current = c.keys.find((k) => k.property === prop && k.frame === f)
    const animated = c.keys.some((k) => k.property === prop)
    const caption = keyLabel + ' · ' + label
    return (
      <div key={prop} className="mi-param">
        <span>{label}</span>
        <input
          aria-label={t('Ajustar ', 'Adjust ') + label}
          type="range"
          min={min}
          max={prop === 'scale' && v <= 3 ? 300 : max}
          step={step}
          value={v * mul}
          onChange={(e) => setValue(prop, +e.target.value / mul)}
        />
        <NumberField
          label={label}
          value={v * mul}
          min={min}
          max={max}
          step={step}
          onCommit={(q) => setValue(prop, q / mul)}
        />
        <button
          title={caption}
          aria-label={caption}
          data-animated={animated}
          aria-pressed={!!current}
          onClick={() => {
            pick(prop)
            if (frame < c.start || frame >= end(c)) seek(c.start + f)
            change(
              { keys: current ? c.keys.filter((k) => k.id !== current.id) : upsert(c, prop, f, v) },
              keyLabel,
            )
          }}
        >
          <Diamond size={12} fill={current ? 'currentColor' : 'none'} />
        </button>
      </div>
    )
  }
  function timing(label: string, mutate: (draft: Clip, max: number) => boolean) {
    const draft = structuredClone(c)
    if (mutate(draft, sourceLength(c, s, p.assets))) change(draft, label)
    else invalid()
  }
  const timingPanel = (
    <Section name={t('Tiempo', 'Timing')} open={ws === 'edit' || ws === 'captions'}>
      <div className="mi-times">
        <span>{tc(c.start, s.fps)}</span>
        <span>→</span>
        <span>{tc(end(c), s.fps)}</span>
      </div>
      {plain(
        t('Duración (s)', 'Duration (s)'),
        c.duration / s.fps,
        1 / s.fps,
        86400,
        (q) => timing(labelEdit, (d, max) => trim(d, 'right', Math.round(q * s.fps) - d.duration, max)),
        0.01,
      )}
      {media && (
        <>
          {plain(
            t('Origen (s)', 'In point (s)'),
            c.offset / s.fps,
            0,
            86400,
            (q) => timing(labelEdit, (d, max) => slip(d, q * s.fps - d.offset, max)),
            0.001,
          )}
          {plain(
            t('Velocidad', 'Speed'),
            c.speed,
            0.25,
            4,
            (q) => timing(t('Velocidad', 'Speed'), (d, max) => retime(d, q, max)),
            0.05,
          )}
          {c.kind === 'video' && <SceneDetector {...props} />}
        </>
      )}
    </Section>
  )

  function alignTo(x: number, y: number, patch: Partial<Clip> = {}) {
    let keys = c.keys
    const values = { x, y, ...patch }
    for (const prop of ['x', 'y', 'fontSize', 'scale'] as const) {
      if (values[prop] !== undefined && keys.some((k) => k.property === prop))
        keys = upsert({ ...c, keys }, prop, f, values[prop]!)
    }
    change({ ...values, keys }, labelEdit)
  }
  function styleCaption(id: string) {
    if (!id) return
    const fontSize = Math.round(
      Math.max(
        12,
        Math.min(s.width, s.height) * (id === 'vertical' ? 0.071 : id === 'minimal' ? 0.046 : 0.057),
      ),
    )
    alignTo(0, Math.round(s.height * (id === 'vertical' ? 0.235 : 0.345)), {
      fontSize,
      bg: id === 'dark' ? '#141622ed' : id === 'highlight' ? '#ffe56a' : 'transparent',
      color: id === 'highlight' ? '#141622' : id === 'vertical' ? '#ffe56a' : '#ffffff',
      bold: id !== 'minimal',
      italic: false,
      spacing: 0,
      lineHeight: 1.13,
      font: 'Inter Variable',
      align: 'center',
      stroke: id === 'stroke' || id === 'vertical' ? Math.max(1, Math.round(fontSize * 0.065)) : 0,
      shadow: id === 'classic' || id === 'vertical' ? Math.round(fontSize * 0.15) : 0,
    })
  }
  const textPanel = (title || graphic) && (
    <Section name={title ? t('Texto', 'Text') : t('Forma', 'Shape')} open={ws !== 'motion' && ws !== 'color'}>
      {title ? (
        <>
          <textarea
            aria-label={t('Texto', 'Text')}
            rows={2}
            spellCheck
            value={c.text}
            onChange={(e) => change({ text: e.target.value }, labelEdit, c.id + 'text')}
          />
          {c.kind === 'caption' &&
            choices(
              t('Estilo', 'Style'),
              '',
              [
                ['', t('Aplicar…', 'Apply…')],
                ['classic', t('Clásico', 'Classic')],
                ['minimal', t('Minimalista', 'Minimal')],
                ['dark', t('Fondo oscuro', 'Dark background')],
                ['stroke', t('Contorno', 'Outline')],
                ['highlight', t('Resaltado', 'Highlight')],
                ['vertical', 'Vertical'],
              ],
              styleCaption,
            )}
          {choices(
            t('Fuente', 'Font'),
            c.font,
            ['Inter Variable', 'IBM Plex Mono', 'Arial', 'Georgia', 'serif', 'sans-serif', 'monospace'].map(
              (x) => [x, x],
            ),
            (font) => change({ font }),
          )}
          {choices(
            t('Alinear', 'Align'),
            c.align,
            [
              ['left', t('Izquierda', 'Left')],
              ['center', t('Centro', 'Center')],
              ['right', t('Derecha', 'Right')],
            ],
            (a) => change({ align: a as Clip['align'] }),
          )}
          <div className="mi-line">
            {flag(t('Negrita', 'Bold'), c.bold, (bold) => change({ bold }))}
            {flag(t('Cursiva', 'Italic'), c.italic, (italic) => change({ italic }))}
          </div>
          {choices(
            t('Animación', 'Animation'),
            ['typewriter', 'counter'].includes(c.shape) ? c.shape : 'rect',
            [
              ['rect', t('Fijo', 'Static')],
              ['typewriter', t('Máquina de escribir', 'Typewriter')],
              ['counter', t('Contador', 'Counter')],
            ],
            (shape) => change({ shape }),
          )}
          {c.shape === 'counter' && (
            <small>{t('Escribe el número final en Texto.', 'Enter the final number as text.')}</small>
          )}
        </>
      ) : (
        choices(
          t('Forma', 'Shape'),
          c.shape,
          [
            ['rect', t('Rectángulo', 'Rectangle')],
            ['circle', t('Círculo', 'Circle')],
            ['triangle', t('Triángulo', 'Triangle')],
            ['line', t('Línea', 'Line')],
            ['arrow', t('Flecha', 'Arrow')],
            ['bar', t('Barra animada', 'Animated bar')],
          ],
          (shape) => change({ shape }),
        )
      )}
      {param('fontSize')}
      <div className="mi-line">
        {color('Color', c.color, (color) => change({ color }, labelEdit, c.id + 'color'))}
        {title && color(t('Fondo', 'Background'), c.bg, (bg) => change({ bg }, labelEdit, c.id + 'bg'))}
      </div>
      {title &&
        flag(t('Fondo transparente', 'Transparent background'), c.bg === 'transparent', (x) =>
          change({ bg: x ? 'transparent' : '#111122' }),
        )}
      {title && (
        <details>
          <summary>
            <ChevronDown size={13} />
            {t('Tipografía', 'Typography')}
          </summary>
          <div className="mi-body">
            {plain(
              t('Interlineado', 'Line height'),
              c.lineHeight,
              0.5,
              4,
              (lineHeight) => change({ lineHeight }),
              0.05,
            )}
            {plain(
              t('Espaciado', 'Letter spacing'),
              c.spacing,
              -20,
              100,
              (spacing) => change({ spacing }),
              0.1,
            )}
            {plain(t('Contorno', 'Outline'), c.stroke, 0, 50, (stroke) => change({ stroke }), 0.5)}
          </div>
        </details>
      )}
    </Section>
  )
  const transformPanel = visual && (
    <Section name={t('Transformar', 'Transform')} open={ws !== 'color' && ws !== 'audio' && ws !== 'motion'}>
      {['x', 'y', 'scale', 'scaleY', 'rotation', 'opacity'].map(param)}
      <div className="mi-line">
        <button
          aria-pressed={c.flipX}
          title={t('Voltear horizontal', 'Flip horizontal')}
          onClick={() => change({ flipX: !c.flipX })}
        >
          <FlipHorizontal2 size={15} />
        </button>
        <button
          aria-pressed={c.flipY}
          title={t('Voltear vertical', 'Flip vertical')}
          onClick={() => change({ flipY: !c.flipY })}
        >
          <FlipVertical2 size={15} />
        </button>
        <button onClick={() => alignTo(0, 0)}>{t('Centrar', 'Center')}</button>
        <button
          title={t('Restablecer transformación y sus claves', 'Reset transforms and their keys')}
          onClick={() =>
            change({
              x: 0,
              y: 0,
              rotation: 0,
              scale: 1,
              scaleY: 1,
              opacity: 1,
              flipX: false,
              flipY: false,
              keys: c.keys.filter(
                (k) => !['x', 'y', 'rotation', 'scale', 'scaleY', 'opacity'].includes(k.property),
              ),
            })
          }
        >
          <RotateCcw size={13} />
        </button>
      </div>
    </Section>
  )
  const blendPanel = visual && (
    <Section name={t('Composición y máscara', 'Compositing & mask')} open={ws === 'composite'}>
      {choices(
        t('Posición', 'Position'),
        '',
        [
          ['', t('Alinear…', 'Align…')],
          ['top', t('Tercio superior', 'Upper third')],
          ['middle', t('Centro', 'Center')],
          ['bottom', t('Tercio inferior', 'Lower third')],
          ['left', t('Tercio izquierdo', 'Left third')],
          ['right', t('Tercio derecho', 'Right third')],
          ['pip', 'PiP ↘'],
        ],
        (id) => {
          if (!id) return
          if (id === 'pip') {
            alignTo(Math.round(0.32 * s.width), Math.round(0.32 * s.height), { scale: 0.28 })
          } else
            alignTo(
              Math.round(s.width * (id === 'left' ? -1 / 6 : id === 'right' ? 1 / 6 : 0)),
              Math.round(s.height * (id === 'top' ? -1 / 6 : id === 'bottom' ? 1 / 6 : 0)),
            )
        },
      )}
      {choices(
        t('Mezcla', 'Blend'),
        c.blend,
        [
          ['source-over', 'Normal'],
          ['multiply', t('Multiplicar', 'Multiply')],
          ['screen', t('Trama', 'Screen')],
          ['overlay', t('Superponer', 'Overlay')],
          ['lighter', t('Añadir', 'Add')],
          ['darken', t('Oscurecer', 'Darken')],
          ['lighten', t('Aclarar', 'Lighten')],
        ],
        (blend) => change({ blend: blend as Clip['blend'] }),
      )}
      {choices(
        t('Máscara', 'Mask'),
        c.mask,
        [
          ['none', t('Ninguna', 'None')],
          ['rect', t('Rectángulo', 'Rectangle')],
          ['circle', t('Círculo', 'Circle')],
          ['triangle', t('Triángulo', 'Triangle')],
        ],
        (mask) => change({ mask }),
      )}
      {c.mask !== 'none' && (
        <>
          {flag(t('Invertir máscara', 'Invert mask'), c.invert, (invert) => change({ invert }))}
          {plain(t('Suavizado', 'Feather'), c.feather, 0, 50, (feather) => change({ feather }))}
        </>
      )}
      {plain(t('Sombra', 'Shadow'), c.shadow, 0, 100, (shadow) => change({ shadow }))}
      {(['cropL', 'cropR', 'cropT', 'cropB'] as const).map((p, i) => (
        <div key={p}>
          {plain(
            [
              t('Corte izq. %', 'Crop left %'),
              t('Corte der. %', 'Crop right %'),
              t('Corte sup. %', 'Crop top %'),
              t('Corte inf. %', 'Crop bottom %'),
            ][i],
            c[p] * 100,
            0,
            100,
            (v) => change({ [p]: v / 100 }),
            0.1,
          )}
        </div>
      ))}
    </Section>
  )
  function transition(side: 'transition' | 'out') {
    const title = side === 'out' ? t('Salida', 'Exit') : t('Entrada', 'Entrance')
    const tr = c[side]
    const update = (next?: Transition) => {
      const draft = structuredClone(trackOf(s, c.id)!)
      const target = draft.clips.find((x) => x.id === c.id)!
      if (side === 'transition' && (next?.type === 'cross' || tr?.type === 'cross')) {
        const frames = next?.type === 'cross' ? next.frames : 0
        const previous = [...draft.clips]
          .sort((a, b) => a.start - b.start)
          .findLast((clip) => clip.start < target.start)
        if (tr?.type === 'cross' && (!previous || end(previous) !== target.start + tr.frames)) {
          // A manual move broke the previous overlap. Never shift unrelated clips to remove it.
          if (!frames) {
            change({ transition: next }, title)
            return
          }
          if (end(previous ?? target) !== target.start) {
            invalid()
            return
          }
        }
        if (!crossDissolve(draft, target, frames, next?.ease ?? 'linear')) {
          notify(
            t(
              'Elige el segundo de dos clips contiguos y una duración menor que ambos.',
              'Select the second of two adjacent clips and a duration shorter than both.',
            ),
          )
          return
        }
        if (!frames) target.transition = next
        edit(title, (d) => {
          d.tracks[d.tracks.findIndex((t) => t.id === draft.id)] = draft
        })
      } else change({ [side]: next }, title)
    }
    const options: Choice[] = [
      ['none', t('Ninguna', 'None')],
      ['fade', t('Fundido', 'Fade')],
      ['dipBlack', t('A negro', 'Dip to black')],
      ['dipWhite', t('A blanco', 'Dip to white')],
      ['left', t('Hacia izquierda', 'Slide left')],
      ['right', t('Hacia derecha', 'Slide right')],
      ['up', t('Hacia arriba', 'Slide up')],
      ['down', t('Hacia abajo', 'Slide down')],
      ['wipe', t('Barrido', 'Wipe')],
      ['zoom', 'Zoom'],
      ['blur', t('Desenfoque', 'Blur')],
    ]
    if (side === 'transition') options.splice(1, 0, ['cross', t('Fundido cruzado', 'Cross dissolve')])
    const max = Math.max(
      1,
      c.duration - (side === 'out' ? (c.transition?.frames ?? 0) : (c.out?.frames ?? 0)),
    )
    return (
      <div className="mi-transition">
        {choices(title, tr?.type ?? 'none', options, (type) => {
          const prev = trackOf(s, c.id)?.clips.find((x) => end(x) === c.start)
          const size = Math.min(
            tr?.frames ?? Math.max(1, Math.round(s.fps / 2)),
            max,
            type === 'cross' && prev
              ? Math.max(1, prev.duration - 1 - (prev.transition?.frames ?? 0))
              : Infinity,
          )
          update(type === 'none' ? undefined : { type, frames: size, ease: tr?.ease ?? 'linear' })
        })}
        {tr && (
          <>
            {plain(title + t(' · cuadros', ' · frames'), tr.frames, 1, max, (frames) =>
              update({ ...tr, frames }),
            )}
            {choices(t('Curva', 'Curve'), tr.ease, curves(t), (e) => update({ ...tr, ease: e as Ease }))}
          </>
        )}
      </div>
    )
  }
  const transitionPanel = visual && (
    <Section name={t('Transiciones', 'Transitions')} open={ws === 'edit' && (!!c.transition || !!c.out)}>
      {transition('transition')}
      {transition('out')}
      <small>
        {t(
          'Para un fundido cruzado, selecciona el segundo de dos clips contiguos en la misma pista.',
          'For a cross dissolve select the second of two adjacent clips on the same track.',
        )}
      </small>
    </Section>
  )
  const audio = c.audio
  const audioPanel = sound && (
    <Section name="Audio" open={c.kind === 'audio' || ws === 'audio'}>
      {param('volume')}
      {param('pan')}
      <div className="mi-line">
        {flag(t('Silenciar', 'Mute'), audio.mute, (mute) => change({ audio: { ...audio, mute } }))}
        {flag(t('Compresor', 'Compressor'), audio.compress, (compress) =>
          change({ audio: { ...audio, compress } }),
        )}
      </div>
      {plain(
        t('Fundido entrada (s)', 'Fade in (s)'),
        audio.fadeIn / s.fps,
        0,
        c.duration / s.fps,
        (v) => change({ audio: { ...audio, fadeIn: Math.round(v * s.fps) } }),
        0.01,
      )}
      {plain(
        t('Fundido salida (s)', 'Fade out (s)'),
        audio.fadeOut / s.fps,
        0,
        c.duration / s.fps,
        (v) => change({ audio: { ...audio, fadeOut: Math.round(v * s.fps) } }),
        0.01,
      )}
      {plain(t('Paso alto (Hz)', 'High-pass (Hz)'), audio.highpass, 0, 12000, (highpass) =>
        change({ audio: { ...audio, highpass } }),
      )}
      {plain(t('Paso bajo (Hz)', 'Low-pass (Hz)'), audio.lowpass, 100, 20000, (lowpass) =>
        change({ audio: { ...audio, lowpass } }),
      )}
      {plain(
        t('Graves (dB)', 'Bass (dB)'),
        audio.bass,
        -18,
        18,
        (bass) => change({ audio: { ...audio, bass } }),
        0.5,
      )}
      {plain(
        t('Agudos (dB)', 'Treble (dB)'),
        audio.treble,
        -18,
        18,
        (treble) => change({ audio: { ...audio, treble } }),
        0.5,
      )}
    </Section>
  )

  const addFx = (list: Effect[]) =>
    change({ effects: [...c.effects, ...list.map((e) => ({ ...e, id: uid() }))] }, fxLabel)
  function fxPatch(id: string, patch: Partial<Effect>) {
    change({ effects: c.effects.map((e) => (e.id === id ? { ...e, ...patch } : e)) }, fxLabel, c.id + id)
  }
  function fxMove(i: number, delta: number) {
    const effects = [...c.effects]
    const item = effects.splice(i, 1)[0]
    effects.splice(i + delta, 0, item)
    change({ effects }, fxLabel)
  }
  const fxPanel = visual && (
    <Section
      name={fxLabel + ' · ' + c.effects.length}
      open={ws === 'color' || ws === 'composite' || !!c.effects.length}
    >
      <div className="mi-line">
        <select aria-label={t('Efecto', 'Effect')} value={fxType} onChange={(e) => chooseFx(e.target.value)}>
          {Object.entries(effects).map(([id, def]) => (
            <option key={id} value={id}>
              {def[lang]}
            </option>
          ))}
        </select>
        <button className="primary" onClick={() => addFx([makeEffect(fxType)])}>
          {t('Añadir', 'Add')}
        </button>
      </div>
      <small>{effects[fxType].note[lang === 'es' ? 0 : 1]}</small>
      {c.effects.map((fx, i) => (
        <div className="mi-fx" key={fx.id}>
          <div className="mi-line">
            {flag(effects[fx.type][lang], fx.enabled, (enabled) => fxPatch(fx.id, { enabled }))}
            <button title={t('Subir', 'Move up')} disabled={!i} onClick={() => fxMove(i, -1)}>
              <ArrowUp size={13} />
            </button>
            <button
              title={t('Bajar', 'Move down')}
              disabled={i === c.effects.length - 1}
              onClick={() => fxMove(i, 1)}
            >
              <ArrowDown size={13} />
            </button>
            <button
              title={t('Restablecer', 'Reset')}
              onClick={() =>
                change(
                  {
                    effects: c.effects.map((e) => (e === fx ? { ...makeEffect(e.type), id: e.id } : e)),
                    keys: c.keys.filter((k) => k.property !== 'fx:' + fx.id),
                  },
                  fxLabel,
                )
              }
            >
              <RotateCcw size={13} />
            </button>
            <button
              title={t('Quitar efecto', 'Remove effect')}
              onClick={() =>
                change(
                  {
                    effects: c.effects.filter((e) => e.id !== fx.id),
                    keys: c.keys.filter((k) => k.property !== 'fx:' + fx.id),
                  },
                  fxLabel,
                )
              }
            >
              <Trash2 size={13} />
            </button>
          </div>
          {param('fx:' + fx.id)}
          {fx.type === 'chroma' && (
            <>
              {color('Color', fx.color ?? '#00ff00', (color) => fxPatch(fx.id, { color }))}
              {plain(
                t('Suavizado', 'Softness'),
                fx.softness ?? 0.1,
                0,
                1,
                (softness) => fxPatch(fx.id, { softness }),
                0.01,
              )}
            </>
          )}
        </div>
      ))}
      <div className="mi-line">
        <button
          disabled={!c.effects.length}
          onClick={() => {
            setCopy(c.effects)
            notify(t('Efectos copiados', 'Effects copied'))
          }}
        >
          {t('Copiar', 'Copy')}
        </button>
        <button disabled={!fxCopy?.length} onClick={() => fxCopy && addFx(fxCopy)}>
          {t('Pegar', 'Paste')}
        </button>
        <button
          disabled={!c.effects.length}
          onClick={() => {
            const name = prompt(t('Nombre del ajuste', 'Preset name'))?.trim()
            if (!name) return
            try {
              localStorage.setItem('motion.fx.' + name, JSON.stringify(c.effects))
              setPresets([...new Set([...presets, name])])
              setPreset(name)
            } catch {
              notify(t('Error de almacenamiento', 'Storage error'))
            }
          }}
        >
          {t('Guardar ajuste', 'Save preset')}
        </button>
      </div>
      {!!presets.length && (
        <div className="mi-line">
          <select
            aria-label={t('Ajustes', 'Presets')}
            value={preset}
            onChange={(e) => setPreset(e.target.value)}
          >
            <option value="">{t('Ajustes', 'Presets')}</option>
            {presets.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <button
            disabled={!preset}
            onClick={() => {
              try {
                const list: Effect[] = JSON.parse(localStorage.getItem('motion.fx.' + preset) ?? 'null')
                if (!list.every((e) => Object.hasOwn(effects, e.type) && Number.isFinite(e.value)))
                  throw Error()
                addFx(list)
              } catch {
                notify(t('Ajuste inválido', 'Invalid preset'))
              }
            }}
          >
            {t('Aplicar', 'Apply')}
          </button>
          <button
            title={t('Eliminar ajuste', 'Delete preset')}
            disabled={!preset}
            onClick={() => {
              localStorage.removeItem('motion.fx.' + preset)
              setPresets(presets.filter((x) => x !== preset))
              setPreset('')
            }}
          >
            <Trash2 size={13} />
          </button>
        </div>
      )}
    </Section>
  )
  function animate(type: string) {
    const exit = type.endsWith('Out')
    const prop = type.startsWith('slide')
      ? 'x'
      : type === 'bounce'
        ? 'y'
        : type.startsWith('fade')
          ? 'opacity'
          : 'scale'
    const base = c[prop]
    const span = Math.max(1, Math.min(c.duration - 1, Math.round(s.fps * 0.6)))
    const offset = exit ? c.duration - 1 - span : 0
    const from = prop === 'x' ? -s.width : prop === 'y' ? -s.height * 0.3 : prop === 'scale' ? 0.02 : 0
    const steps =
      type === 'pop'
        ? [
            [0, from],
            [0.67, base * 1.16],
            [1, base],
          ]
        : type === 'bounce'
          ? [
              [0, from],
              [0.55, base],
              [0.76, base - s.height * 0.06],
              [1, base],
            ]
          : exit
            ? [
                [0, base],
                [1, prop === 'x' ? s.width : from],
              ]
            : [
                [0, from],
                [1, base],
              ]
    let keys = c.keys.filter((k) => k.property !== prop || k.frame < offset || k.frame > offset + span)
    for (const [pos, v] of steps) keys = upsert({ ...c, keys }, prop, offset + pos * span, v, 'smooth')
    change({ keys }, keyLabel)
    pick(prop)
    seek(c.start + offset)
  }
  const selected = params.find((q) => q[0] === property) ?? params[0]
  const trace = selected?.[0]
  const points = useMemo(
    () =>
      trace ? Array.from({ length: 101 }, (_, i) => valueAt(c, trace, ((c.duration - 1) * i) / 100)) : [],
    [c, trace],
  )
  function keyPanel() {
    if (!selected) return null
    const [prop, , min, max, step] = selected
    const keys = c.keys.filter((k) => k.property === prop).sort((a, b) => a.frame - b.frame)
    const active = keys.find((k) => k.frame === f)
    const prev = keys.findLast((k) => k.frame < f && k.frame >= 0),
      next = keys.find((k) => k.frame > f && k.frame < c.duration)
    const bottom = Math.min(...points),
      top = Math.max(...points)
    const y = (value: number) => (bottom === top ? 24 : 44 - ((value - bottom) / (top - bottom)) * 40)
    const x = (frame: number) => (frame / Math.max(1, c.duration - 1)) * 220
    function put(key: Keyframe, frame: number, move = false) {
      const keys = move ? c.keys.filter((k) => k.id !== key.id) : c.keys
      if (keys.some((k) => k.property === prop && k.frame === frame)) {
        notify(t('Ya hay una clave en ese cuadro.', 'A key already exists here.'))
        return
      }
      change({ keys: [...keys, { ...key, id: move ? key.id : uid(), property: prop, frame }] }, keyLabel)
      seek(c.start + frame)
    }
    return (
      <Section name={t('Fotogramas clave', 'Keyframes') + ' · ' + c.keys.length} open={ws === 'motion'}>
        {choices(
          t('Propiedad', 'Property'),
          prop,
          params.map(([id, label]) => [id, label]),
          pick,
        )}
        {param(prop)}
        <svg
          role="img"
          aria-label={t('Curva de animación', 'Animation curve')}
          viewBox="0 0 220 48"
          className="mi-curve"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect()
            seek(c.start + Math.round(clamp((e.clientX - rect.left) / rect.width, 0, 1) * (c.duration - 1)))
          }}
        >
          <polyline
            points={points.map((v, i) => i * 2.2 + ',' + y(v)).join(' ')}
            stroke="var(--cyan)"
            fill="none"
            strokeWidth="1.3"
          />
          <path d={'M ' + x(f) + ' 0 v48'} stroke="var(--text)" />
          {keys
            .filter((k) => k.frame >= 0 && k.frame < c.duration)
            .map((k) => (
              <circle
                key={k.id}
                cx={x(k.frame)}
                cy={y(k.value)}
                r="3.3"
                fill={k === active ? 'var(--text)' : 'var(--accent)'}
                onClick={(e) => {
                  e.stopPropagation()
                  seek(c.start + k.frame)
                }}
              />
            ))}
        </svg>
        <div className="mi-line">
          <button
            title={t('Anterior', 'Previous')}
            disabled={!prev}
            onClick={() => prev && seek(c.start + prev.frame)}
          >
            <ChevronLeft size={14} />
          </button>
          <button
            onClick={() =>
              change(
                {
                  keys: active
                    ? c.keys.filter((k) => k.id !== active.id)
                    : upsert(c, prop, f, valueAt(c, prop, f)),
                },
                keyLabel,
              )
            }
          >
            {active ? t('Quitar clave', 'Remove key') : t('Añadir clave', 'Add key')}
          </button>
          <button
            title={t('Siguiente', 'Next')}
            disabled={!next}
            onClick={() => next && seek(c.start + next.frame)}
          >
            <ChevronRight size={14} />
          </button>
          <button
            title={t('Copiar clave', 'Copy key')}
            disabled={!active}
            onClick={() => active && setKeyCopy(active)}
          >
            <Copy size={12} />
          </button>
          <button
            disabled={!keyCopy || keyCopy.property !== prop || !!active}
            onClick={() => keyCopy && put(keyCopy, f)}
          >
            {t('Pegar', 'Paste')}
          </button>
        </div>
        {active ? (
          <>
            {plain(t('Cuadro local', 'Local frame'), active.frame, 0, c.duration - 1, (q) =>
              put(active, q, true),
            )}
            {choices(t('Curva', 'Curve'), active.ease, curves(t), (ease) =>
              change({ keys: upsert(c, prop, f, active.value, ease as Ease) }, keyLabel),
            )}
          </>
        ) : (
          <small>
            {t(
              'Activa el rombo, desplaza el cabezal y ajusta el valor.',
              'Enable the diamond, move the playhead and adjust the value.',
            )}
          </small>
        )}
        {!!keys.length && (
          <button onClick={() => change({ keys: c.keys.filter((k) => k.property !== prop) }, keyLabel)}>
            {t('Eliminar claves de esta propiedad', 'Clear property keys')}
          </button>
        )}
        {visual &&
          c.duration > 1 &&
          choices(
            t('Animación', 'Animation'),
            '',
            [
              ['', t('Aplicar…', 'Apply…')],
              ['fadeIn', 'Fade In'],
              ['fadeOut', 'Fade Out'],
              ['slideIn', 'Slide In'],
              ['slideOut', 'Slide Out'],
              ['pop', 'Pop'],
              ['scaleIn', 'Scale In'],
              ['scaleOut', 'Scale Out'],
              ['bounce', 'Bounce'],
            ],
            (v) => v && animate(v),
          )}
        <small>
          {t(
            'Los valores se interpolan en tiempo local del clip.',
            'Values are interpolated in local clip time.',
          )}
        </small>
        {active && (
          <small>
            {t('Rango', 'Range')} {min} – {max} · {t('paso', 'step')} {step}
          </small>
        )}
      </Section>
    )
  }
  const panels = {
    timingPanel,
    textPanel,
    transformPanel,
    blendPanel,
    transitionPanel,
    audioPanel,
    fxPanel,
    keyPanel: keyPanel(),
  }
  const first =
    ws === 'audio'
      ? 'audioPanel'
      : ws === 'motion'
        ? 'keyPanel'
        : ws === 'color'
          ? 'fxPanel'
          : ws === 'composite'
            ? 'blendPanel'
            : title || graphic
              ? 'textPanel'
              : 'transformPanel'
  return (
    <>
      {panels[first]}
      {Object.entries(panels)
        .filter(([k]) => k !== first)
        .map(([id, panel]) => panel && <div key={id}>{panel}</div>)}
    </>
  )
}
