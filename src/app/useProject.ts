import { useEffect, useRef, useState } from 'react'
import { sequence, type Files, type Project } from '../core/model'
import type { EditorProps } from './types'
import { save as store } from './db'
import type { Translate } from './preferences'

type Snapshot = { p: Project; label: string }
export function useProject(
  initial: Project,
  media: Files,
  t: Translate,
  notify: (v: string) => void,
  canvas: HTMLCanvasElement | null,
) {
  const [p, setP] = useState(initial),
    [files, setFiles] = useState(media)
  const current = useRef(initial),
    sources = useRef(media)
  const [status, setStatus] = useState('dirty')
  const past = useRef<Snapshot[]>([]),
    future = useRef<Snapshot[]>([]),
    merge = useRef({ k: '', time: 0 })
  const writing = useRef(0)
  const addFiles = (list: Files, replace = false) => {
    const next = replace ? list : new Map([...sources.current, ...list])
    sources.current = next
    setFiles(next)
  }
  const commit = (next: Project) => {
    current.current = { ...next, updated: Date.now() }
    setP(current.current)
    setStatus('dirty')
  }
  const edit: EditorProps['edit'] = (label, fn, key) => {
    const last = current.current
    // Reuse immutable peak arrays across snapshots. Editing always replaces
    // the asset record and any newly measured wave.
    const next: Project = {
      ...structuredClone({ ...last, assets: [] }),
      assets: last.assets.map((a) => ({ ...a })),
    }
    fn(sequence(next), next)
    if (key === undefined || key !== merge.current.k || Date.now() - merge.current.time > 550) {
      past.current.push({ label, p: last })
      if (past.current.length > 60) past.current.shift()
    }
    merge.current = { k: key || '', time: Date.now() }
    future.current = []
    commit(next)
  }
  function undo(redo = false) {
    const [from, to] = redo ? [future, past] : [past, future]
    const previous = from.current.pop()
    if (previous) {
      to.current.push({ p: current.current, label: previous.label })
      merge.current.k = ''
      commit(previous.p)
      notify((redo ? t('Rehacer', 'Redo') : t('Deshacer', 'Undo')) + ' · ' + previous.label)
    }
  }
  const save = async (manual = false) => {
    const v = ++writing.current,
      project = current.current
    setStatus('saving')
    try {
      let thumb = project.thumb
      if (canvas && canvas.width && canvas.height && sequence(project).tracks.some((t) => t.clips.length)) {
        const card = document.createElement('canvas')
        card.width = 256
        card.height = Math.min(512, Math.max(1, Math.round((256 * canvas.height) / canvas.width)))
        card.getContext('2d')?.drawImage(canvas, 0, 0, card.width, card.height)
        thumb = card.toDataURL('image/jpeg', 0.76)
      }
      await store({ ...project, thumb }, sources.current, manual)
      if (v === writing.current && project === current.current) setStatus('saved')
      return true
    } catch (e) {
      setStatus('error')
      notify(
        t('No se pudo guardar. Descarga una copia completa. ', 'Save failed. Download a full backup. ') +
          String(e),
      )
      return false
    }
  }
  useEffect(() => {
    const id = window.setTimeout(() => void save(), 280)
    const flush = () => {
      if (document.visibilityState === 'hidden') void save()
    }
    document.addEventListener('visibilitychange', flush)
    const beforeHash = () => {
      void save()
    }
    window.addEventListener('hashchange', beforeHash, true)
    return () => {
      clearTimeout(id)
      document.removeEventListener('visibilitychange', flush)
      window.removeEventListener('hashchange', beforeHash, true)
    }
  }, [p, files, canvas])
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (status !== 'saved') {
        event.preventDefault()
        event.returnValue = true
      }
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [status])
  return { p, files, addFiles, current, edit, undo, past: past.current, future: future.current, save, status }
}
