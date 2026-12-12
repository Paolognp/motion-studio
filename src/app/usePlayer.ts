import { useState, useRef, useEffect, useCallback } from 'react'
import { lengthOf, clamp, type Files, type Sequence } from '../core/model'
import { playAudio } from '../core/audio'
export function usePlayer(s: Sequence, files: Files, notify: (msg: string) => void) {
  const [frame, setFrame] = useState(0),
    [playing, setPlaying] = useState(false),
    [volume, setVolume] = useState(1),
    [meters, setMeters] = useState<Record<string, number>>({})
  const handle = useRef<AbortController | null>(null)
  const output = useRef<Awaited<ReturnType<typeof playAudio>> | null>(null)
  const pause = useCallback(() => {
    handle.current?.abort()
    handle.current = null
    output.current = null
    setPlaying(false)
    setMeters({})
  }, [])
  const seek = (v: number) => {
    pause()
    setFrame(clamp(Math.round(v), 0, 1e8))
  }
  useEffect(
    () => () => {
      handle.current?.abort()
    },
    [],
  )
  useEffect(() => {
    output.current?.volume(volume)
  }, [volume])
  const toggle = async () => {
    if (handle.current) {
      pause()
      return
    }
    const duration = lengthOf(s)
    if (!duration) return
    const ctrl = new AbortController()
    handle.current = ctrl
    const start = frame >= duration - 1 ? 0 : frame
    setPlaying(true)
    setFrame(start)
    try {
      const clock = await playAudio(s, files, start, ctrl.signal, volume).catch((error) => {
        if (
          ctrl.signal.aborted ||
          !(error instanceof DOMException && ['TimeoutError', 'NotAllowedError'].includes(error.name))
        )
          throw error
        const begin = performance.now()
        notify(
          document.documentElement.lang === 'es'
            ? 'Salida de audio suspendida. Vista previa sin sonido.'
            : 'Audio output suspended. Silent preview.',
        )
        return {
          frame: () => start + ((performance.now() - begin) * s.fps) / 1000,
          meters: () => ({}),
          volume: () => {},
        }
      })
      if (ctrl.signal.aborted) return
      output.current = clock
      let last = 0
      const tick = (now: number) => {
        if (ctrl.signal.aborted) return
        const n = Math.floor(clock.frame())
        if (n >= duration) {
          pause()
          setFrame(duration - 1)
          return
        }
        setFrame(n)
        if (now - last >= 80) {
          setMeters(clock.meters())
          last = now
        }
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    } catch (e) {
      if (!ctrl.signal.aborted) {
        pause()
        notify(String(e))
      }
    }
  }
  return { frame, seek, playing, toggle, pause, volume, setVolume, meters }
}
