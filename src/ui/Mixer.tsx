import { useState } from 'react'
import { AudioLines, ChevronRight, SlidersHorizontal, Volume2, VolumeX, LockKeyhole } from 'lucide-react'
import { clipOf, sound, trackOf, uid, type AudioSettings, type Track } from '../core/model'
import { analyzeClip, toDb } from '../core/audio'
import { loadPCM } from '../core/import'
import type { EditorProps } from '../app/types'
import './mixer.css'

type Props = EditorProps & { meters: Record<string, number> }
function db(v: number) {
  return v > 0 ? toDb(v).toFixed(1) : '−∞'
}
function Level({ peak, label }: { peak: number; label: string }) {
  const fraction = Math.min(1, Math.max(0, (toDb(peak) + 60) / 60))
  return (
    <div
      className={'mx-level' + (peak >= 1 ? ' mx-over' : '')}
      role="meter"
      aria-label={label}
      aria-valuemin={-60}
      aria-valuemax={0}
      aria-valuenow={fraction * 60 - 60}
      aria-valuetext={db(peak) + ' dBFS'}
    >
      <span>
        <i style={{ width: (1 - fraction) * 100 + '%' }} />
      </span>
      <output>{db(peak)} dBFS</output>
    </div>
  )
}

function Strip({ editor: e, track }: { editor: Props; track?: Track }) {
  const { s, edit, t, meters } = e
  const id = track?.id ?? 'master'
  const name = track?.name ?? 'Master'
  const a = track?.audio ?? s.master
  const locked = !!track?.locked
  const peak = meters[id] ?? 0
  const set = (patch: Partial<AudioSettings>, merge?: string) => {
    edit(
      t('Mezcla', 'Mixer') + ' · ' + name,
      (draft) => {
        const target = track ? draft.tracks.find((t) => t.id === id)?.audio : draft.master
        if (target && !locked) Object.assign(target, patch)
      },
      merge ? 'mix' + id + merge : undefined,
    )
  }
  function fader(
    key: 'volume' | 'pan' | 'bass' | 'treble' | 'lowpass' | 'highpass',
    label: string,
    min: number,
    max: number,
    step: number,
    readout: string,
  ) {
    return (
      <label className="mx-fader">
        <span>{label}</span>
        <input
          type="range"
          aria-label={name + ' · ' + label}
          disabled={locked}
          min={min}
          max={max}
          step={step}
          value={a[key]}
          onDoubleClick={() => set({ [key]: sound()[key] })}
          onChange={(ev) => set({ [key]: ev.currentTarget.valueAsNumber }, key)}
        />
        <output>{readout}</output>
      </label>
    )
  }
  const mute = t('Silenciar', 'Mute') + ' · ' + name
  return (
    <section className={'mx-strip' + (!track ? ' mx-master' : '')} aria-label={name}>
      <div className="mx-heading">
        {locked ? (
          <LockKeyhole size={13} />
        ) : track ? (
          <AudioLines size={14} />
        ) : (
          <SlidersHorizontal size={14} />
        )}
        <strong title={name}>{name}</strong>
        {track ? (
          <button
            disabled={locked}
            aria-pressed={track.solo}
            aria-label={'Solo · ' + name}
            onClick={() =>
              edit('Solo · ' + name, (draft) => {
                const tr = draft.tracks.find((tr) => tr.id === id)
                if (tr && !tr.locked) tr.solo = !tr.solo
              })
            }
          >
            Solo
          </button>
        ) : (
          <button
            aria-pressed={!!a.limit}
            title={t('Límite de muestra ±0,98', 'Sample ceiling ±0.98')}
            onClick={() => set({ limit: !a.limit })}
          >
            {t('Limitador', 'Limiter')}
          </button>
        )}
        <button
          title={mute}
          aria-label={mute}
          disabled={locked}
          aria-pressed={a.mute}
          onClick={() => set({ mute: !a.mute })}
        >
          {a.mute ? <VolumeX size={15} /> : <Volume2 size={15} />}
        </button>
      </div>
      <Level peak={peak} label={t('Pico', 'Peak') + ' · ' + name} />
      {peak >= 1 ? (
        <small className="mx-warning">
          {t('Pico ≥ 0 dBFS. Baja la ganancia.', 'Peak ≥ 0 dBFS. Reduce gain.')}
        </small>
      ) : !track && a.limit && meters.preLimit > 0.98 ? (
        <small className="mx-warning">{t('Limitando picos', 'Limiting peaks')}</small>
      ) : null}
      {fader('volume', t('Volumen', 'Volume'), 0, 4, 0.01, db(a.volume) + ' dB')}
      {fader(
        'pan',
        t('Balance', 'Pan'),
        -1,
        1,
        0.01,
        a.pan === 0 ? 'C' : (a.pan < 0 ? 'L ' : 'R ') + Math.round(Math.abs(a.pan) * 100),
      )}
      <details>
        <summary>
          <ChevronRight size={13} />
          {t('EQ y dinámica', 'EQ & dynamics')}
        </summary>
        {fader('bass', t('Graves', 'Bass'), -18, 18, 0.5, a.bass + ' dB')}
        {fader('treble', t('Agudos', 'Treble'), -18, 18, 0.5, a.treble + ' dB')}
        {fader(
          'highpass',
          t('Pasaaltos', 'High-pass'),
          0,
          12000,
          10,
          a.highpass ? a.highpass + ' Hz' : 'Off',
        )}
        {fader(
          'lowpass',
          t('Pasabajos', 'Low-pass'),
          100,
          20000,
          10,
          a.lowpass < 20000 ? a.lowpass + ' Hz' : 'Off',
        )}
        <div className="mx-buttons">
          <button disabled={locked} aria-pressed={a.compress} onClick={() => set({ compress: !a.compress })}>
            {t('Compresor', 'Compressor')}
          </button>
          <button disabled={locked} onClick={() => set({ ...sound(), limit: false })}>
            {t('Reiniciar', 'Reset')}
          </button>
        </div>
      </details>
    </section>
  )
}

function ClipAnalysis({ editor: e }: { editor: Props }) {
  const { clip, s, p, files, t, notify, edit } = e
  const [busy, setBusy] = useState(false)
  const asset = p.assets.find((a) => a.id === clip?.assetId)
  const blob = asset && files.get(asset.id)
  if (!clip || !asset?.hasAudio || !blob || clip.speed <= 0) return null
  const c = clip
  const disabled = busy || trackOf(s, c.id)?.locked
  const animated = c.keys.some((k) => k.property === 'volume')
  async function run(normalize: boolean) {
    setBusy(true)
    try {
      const pcm = await loadPCM(blob!)
      if (!pcm) throw new Error(t('Falta la pista de audio.', 'Missing audio track.'))
      const { peak, quiet } = analyzeClip(pcm, c, s.fps)
      if (normalize) {
        if (!peak) return notify(t('El clip está en silencio.', 'The clip is silent.'))
        const volume = Math.min(4, 10 ** (-3 / 20) / peak)
        edit(t('Normalizar pico', 'Normalize peak'), (draft) => {
          const dest = clipOf(draft, c.id)
          if (dest && !trackOf(draft, c.id)?.locked) dest.audio.volume = volume
        })
        notify(t('Pico tras ganancia', 'Peak after gain') + ' · ' + db(peak * volume) + ' dBFS')
      } else {
        const fresh = quiet.filter(
          (q) => !s.markers.some((m) => m.category === 'silence' && m.frame === q.start),
        )
        if (!fresh.length) return notify(t('Sin silencios nuevos de 0,5 s.', 'No new 0.5 s silences.'))
        edit(t('Marcar silencios', 'Mark silences'), (draft) => {
          for (const q of fresh.slice(0, 200)) {
            draft.markers.push({
              id: uid(),
              name: t('Silencio', 'Silence') + ' · ' + ((q.end - q.start) / s.fps).toFixed(2) + ' s',
              frame: q.start,
              category: 'silence',
              color: '#46cfc4',
              description: c.name,
            })
          }
        })
        notify(t('Silencios marcados', 'Silences marked') + ' · ' + Math.min(200, fresh.length))
      }
    } catch (err) {
      notify(String(err))
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="mx-strip mx-analysis">
      <strong title={c.name}>{c.name}</strong>
      <small>{t('PCM del recorte antes de efectos', 'Trimmed PCM before effects')}</small>
      <div className="mx-buttons">
        <button
          disabled={disabled || animated}
          title={t(
            'Pico de muestra, máximo 4×. Requiere volumen fijo.',
            'Sample peak, 4× maximum. Requires static gain.',
          )}
          onClick={() => run(true)}
        >
          {t('Pico a −3 dBFS', 'Peak to −3 dBFS')}
        </button>
        <button
          disabled={disabled}
          title={t(
            '−45 dBFS durante 0,5 s o más. Hasta 200 marcas.',
            '−45 dBFS for 0.5 s or more. Up to 200 markers.',
          )}
          onClick={() => run(false)}
        >
          {t('Marcar silencios', 'Mark silences')}
        </button>
      </div>
    </section>
  )
}

export function Mixer(e: Props) {
  return (
    <div className="ms-mixer">
      <div className="mx-intro">
        <strong>{e.t('Mezclador', 'Mixer')}</strong>
        <small>
          {e.s.sampleRate / 1000} kHz · {e.t('Estéreo', 'Stereo')}
        </small>
      </div>
      <Strip editor={e} />
      <ClipAnalysis editor={e} />
      {e.s.tracks
        .filter(
          (track) =>
            ['audio', 'video'].includes(track.kind) ||
            track.clips.some((c) => c.kind === 'audio' || c.kind === 'video'),
        )
        .map((track) => (
          <Strip key={track.id} editor={e} track={track} />
        ))}
    </div>
  )
}
