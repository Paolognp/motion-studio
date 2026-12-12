import type { Project, Sequence, Files, Lang, Kind, Clip } from '../core/model'
export type Workspace = 'edit' | 'media' | 'motion' | 'color' | 'audio' | 'captions' | 'composite'
export interface EditorProps {
  p: Project
  s: Sequence
  files: Files
  lang: Lang
  t: (es: string, en: string) => string
  ws: Workspace
  setWs: (v: Workspace) => void
  frame: number
  seek: (f: number) => void
  playing: boolean
  toggle: () => void
  pause: () => void
  ids: string[]
  select: (ids: string[]) => void
  clip?: Clip
  edit: (label: string, fn: (s: Sequence, p: Project) => void, merge?: string) => void // immutable draft, merge same id within 500ms
  change: (patch: Partial<Clip>, label?: string, merge?: string) => void // selected primary only
  insert: (kind: Kind, assetId?: string, trackId?: string, frame?: number, patch?: Partial<Clip>) => void
  notify: (message: string) => void
  canvas: HTMLCanvasElement | null
}
