import Dexie, { type Table } from 'dexie'
import type { Project, Files } from '../core/model'
type Row = { project: string; key: string; blob: Blob | ArrayBuffer; mime?: string }
export type Version = { key?: number; project: string; label: string; date: number; snapshot: Project }
class Studio extends Dexie {
  projects!: Table<Project, string>
  sources!: Table<Row, [string, string]>
  history!: Table<Version, number>
  constructor() {
    super('motion-studio')
    this.version(1).stores({
      projects: 'id,updated',
      sources: '[project+key], project',
      history: '++key,project,date',
    })
  }
}
export const db = new Studio()
export async function getFiles(project: string): Promise<Files> {
  return new Map(
    (await db.sources.where({ project }).toArray()).map((r) => [
      r.key,
      r.blob instanceof Blob ? r.blob : new Blob([r.blob], { type: r.mime }),
    ]),
  )
}
export function erase(project: string) {
  return db.transaction('rw', [db.projects, db.sources, db.history], async () => {
    await db.projects.delete(project)
    await db.sources.where({ project }).delete()
    await db.history.where({ project }).delete()
  })
}
// Do not rewrite immutable files at every autosave. Proxy replacements
// have a different Blob identity, even if the encoded length is unchanged.
const written = new WeakMap<Blob, string>()
let storeBytes = false
// Some WebKit profiles reject Blob structured cloning. Retry the atomic
// write with bounded byte payloads only for this specific failure.
export async function save(p: Project, files: Files, manual = false) {
  try {
    return await persist(p, files, manual, storeBytes)
  } catch (err) {
    if (storeBytes || !/(blob|file data|datacloneerror)/i.test(String(err))) throw err
    storeBytes = true
    return persist(p, files, manual, true)
  }
}
function persist(p: Project, files: Files, manual: boolean, bytes: boolean) {
  return db
    .transaction('rw', [db.projects, db.sources, db.history], async () => {
      const project = p.id
      await db.projects.put(p)
      const keys = new Set((await db.sources.where({ project }).primaryKeys()).map(([, key]) => key))
      const needed = new Set(p.assets.map((a) => a.id))
      const proxies = new Set(p.assets.filter((a) => a.proxy).map((a) => a.id + ':proxy'))
      const done: [Blob, string][] = []
      for (const [key, blob] of files) {
        if (!needed.has(key) && !proxies.has(key)) continue
        if (keys.has(key) && (!key.endsWith(':proxy') || written.get(blob) === project + key)) continue
        if (bytes) {
          if (blob.size > 64 * 1024 * 1024) throw Error('IndexedDB · 64 MiB max. / archivo')
          await db.sources.put({
            project,
            key,
            blob: await Dexie.waitFor(blob.arrayBuffer()),
            mime: blob.type,
          })
        } else await db.sources.put({ project, key, blob })
        done.push([blob, project + key])
      }
      const prev = await db.history.where({ project }).reverse().sortBy('date')
      if (manual || !prev.length || Date.now() - prev[0].date > 90000) {
        await db.history.add({ label: manual ? 'Manual' : 'Auto', date: Date.now(), snapshot: p, project })
        const old = prev.filter((v) => v.label === 'Auto').slice(7)
        await db.history.bulkDelete(old.map((v) => v.key!))
        for (const v of prev) if (!old.includes(v)) for (const a of v.snapshot.assets) needed.add(a.id)
        for (const key of keys)
          if (!key.endsWith(':proxy') && !needed.has(key)) await db.sources.delete([project, key])
      }
      for (const key of keys)
        if (key.endsWith(':proxy') && !proxies.has(key)) await db.sources.delete([project, key])
      return done
    })
    .then((done) => {
      for (const [blob, k] of done) written.set(blob, k)
    })
}
