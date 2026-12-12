import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Home } from '../ui/Home'
import { Modal } from '../ui/Modal'
import { type Files, type Project, uid, makeProject } from '../core/model'
import { unpack } from '../core/format'
import { type Shared, initialPrefs, translator } from './preferences'
import { db, getFiles, erase, save } from './db'
const Editor = lazy(() => import('./Editor'))
const Tools = lazy(() => import('../ui/Tools').then((m) => ({ default: m.Tools })))
const empty = makeProject('Media Tools')
export function App() {
  const [projects, setProjects] = useState<Project[]>([]),
    [current, setCurrent] = useState<{ p: Project; files: Files; pick?: boolean }>(),
    [modal, show] = useState(''),
    [prefs, setPrefs] = useState(initialPrefs),
    [msg, setMsg] = useState(''),
    [busy, setBusy] = useState(false)
  const t = translator(prefs.lang),
    input = useRef<HTMLInputElement>(null),
    timer = useRef(0)
  const notify = useCallback((v: string) => {
    setMsg(v)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMsg(''), 6500)
  }, [])
  const refresh = async () => setProjects(await db.projects.orderBy('updated').reverse().toArray())
  useEffect(() => {
    const onHash = async () => {
      try {
        const id = location.hash.slice(1)
        if (id) {
          const p = await db.projects.get(id)
          if (p) {
            setCurrent({ p, files: await getFiles(id) })
            return
          }
        }
        setCurrent(undefined)
        await refresh()
      } catch (e) {
        notify(String(e))
      }
    }
    void onHash()
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [notify])
  useEffect(() => {
    document.documentElement.lang = prefs.lang
    document.documentElement.dataset.theme = prefs.theme
    try {
      localStorage.setItem('motion.preferences', JSON.stringify(prefs))
    } catch {
      notify(t('Preferencias no guardadas', 'Preferences unavailable'))
    }
  }, [prefs])
  const shared: Shared = {
    prefs,
    t,
    settings: () => show('settings'),
    notify,
    apply: (v) => setPrefs((p) => ({ ...p, ...v })),
  }
  function create(p: Project, files: Files = new Map(), pick = false) {
    history.replaceState(null, '', '#' + p.id)
    setCurrent({ p, files, pick })
  }
  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    try {
      await fn()
      await refresh()
    } catch (e) {
      notify(String(e).slice(0, 320))
    } finally {
      setBusy(false)
    }
  }
  function leave() {
    history.replaceState(null, '', location.pathname + location.search)
    setCurrent(undefined)
    void refresh().catch((e) => notify(String(e)))
  }
  const close = () => show('')
  return (
    <>
      <Suspense fallback={<div className="loading">Motion Studio</div>}>
        {current ? (
          <Editor
            key={current.p.id}
            {...shared}
            initial={current.p}
            media={current.files}
            autoPick={!!current.pick}
            leave={leave}
          />
        ) : (
          <Home
            {...shared}
            lang={prefs.lang}
            projects={projects}
            open={(id) =>
              void run(async () => {
                const p = await db.projects.get(id)
                if (p) create(p, await getFiles(id))
              })
            }
            create={create}
            remove={(id) => void run(() => erase(id))}
            update={(p) => void run(() => db.projects.put(p))}
            duplicate={(id) =>
              void run(async () => {
                const p = projects.find((p) => p.id === id)!
                await save(
                  {
                    ...p,
                    id: uid(),
                    name: p.name + t(' · Copia', ' · Copy'),
                    updated: Date.now(),
                    created: Date.now(),
                  },
                  await getFiles(id),
                )
              })
            }
            importProject={() => input.current?.click()}
            tools={() => show('tools')}
          />
        )}
        {modal === 'tools' && (
          <Modal wide close={close}>
            <Tools p={empty} files={new Map()} close={close} t={t} proxy={() => {}} />
          </Modal>
        )}
      </Suspense>
      <input
        hidden
        data-testid="project-input"
        type="file"
        ref={input}
        accept=".motionstudio"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file)
            void run(async () => {
              const { p, files, complete } = await unpack(file)
              create(p, files)
              if (!complete)
                notify(t('Abre cada medio para volver a vincularlo.', 'Open each asset to relink.'))
            })
        }}
      />
      {modal === 'settings' && (
        <Modal close={close} title={t('Preferencias', 'Preferences')}>
          <Preferences {...shared} />
        </Modal>
      )}
      {busy && <div className="loading">{t('Procesando…', 'Processing…')}</div>}
      {msg && (
        <button role="status" className="toast" onClick={() => setMsg('')}>
          {msg}
        </button>
      )}
    </>
  )
}
function Preferences({ prefs, apply, t }: Shared) {
  const [space, stats] = useState('—')
  useEffect(() => {
    void navigator.storage
      ?.estimate?.()
      .then((o) =>
        stats(Math.round((o.usage || 0) / 1048576) + ' / ' + Math.round((o.quota || 0) / 1048576) + ' MiB'),
      )
  }, [])
  const caps: Record<string, boolean> = {
    WebAssembly: 'WebAssembly' in window,
    Worker: 'Worker' in window,
    WebCodecs: 'VideoEncoder' in window && 'VideoDecoder' in window,
    Canvas: !!document.createElement('canvas').getContext('2d'),
    WebGL: !!document.createElement('canvas').getContext('webgl2'),
    WebAudio: 'AudioContext' in window,
    IndexedDB: 'indexedDB' in window,
    OPFS: !!navigator.storage?.getDirectory,
    OffscreenCanvas: 'OffscreenCanvas' in window,
  }
  return (
    <div className="content stack">
      <label>
        {t('Idioma', 'Language')}
        <select
          aria-label="Idioma / Language"
          value={prefs.lang}
          onChange={(e) => apply({ lang: e.target.value === 'es' ? 'es' : 'en' })}
        >
          <option value="es">Español</option>
          <option value="en">English</option>
        </select>
      </label>
      <label>
        {t('Tema', 'Theme')}
        <select value={prefs.theme} onChange={(e) => apply({ theme: e.target.value as typeof prefs.theme })}>
          <option value="dark">{t('Oscuro', 'Dark')}</option>
          <option value="light">{t('Claro', 'Light')}</option>
          <option value="system">{t('Sistema', 'System')}</option>
        </select>
      </label>
      <button onClick={() => apply({ left: 268, right: 294, bottom: 318 })}>
        {t('Restablecer paneles', 'Reset layout')}
      </button>
      <h3>{t('Privacidad y almacenamiento', 'Privacy & storage')}</h3>
      <strong>{space}</strong>
      <p>
        {t(
          'Tus archivos y proyectos se procesan en este dispositivo y se guardan en IndexedDB sin cifrado adicional. No se envían a servicios externos. Elimina proyectos desde Inicio o borra los datos del sitio para quitarlo todo. El navegador puede liberar espacio y borrar proyectos. Descarga copias completas con frecuencia.',
          'Your files and projects stay on this device in IndexedDB without additional encryption. Nothing is sent to external services. Delete projects from Home or clear site data to remove everything. Your browser may evict projects. Save full backups regularly.',
        )}
      </p>
      <details>
        <summary>{t('Capacidades del navegador', 'Browser features')}</summary>
        <p>
          {Object.entries(caps).map(([k, v]) => (
            <span className="cap" key={k}>
              {v ? '✓' : '×'} {k}{' '}
            </span>
          ))}
        </p>
      </details>
      <small>
        Motion Studio 1.0.0 ·{' '}
        <a href="./licenses/index.html" target="_blank" rel="noreferrer">
          {t('Licencias', 'Licenses')}
        </a>
      </small>
    </div>
  )
}
