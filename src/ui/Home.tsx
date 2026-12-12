import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import {
  Archive,
  ArchiveRestore,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronRight,
  Clapperboard,
  Copy,
  Ellipsis,
  Folder,
  FolderOpen,
  HardDrive,
  LayoutGrid,
  LoaderCircle,
  Pencil,
  Play,
  Plus,
  Search,
  Settings2,
  Star,
  Trash2,
  Upload,
  Video,
  X,
  Repeat2,
  List,
  FolderClosed,
} from 'lucide-react'
import {
  lengthOf,
  makeProject,
  makeSequence,
  sequence,
  tc,
  type Files,
  type Lang,
  type Project,
} from '../core/model'
import { artwork } from '../core/artwork'
import {
  templates,
  demoTemplate,
  buildTemplate,
  type Copy as Translator,
  type Template,
} from '../core/templates'
import { lessons } from './lessons'
import './home.css'

interface HomeProps {
  lang: Lang
  t: Translator
  projects: Project[]
  open: (id: string) => void
  create: (p: Project, files?: Files, importMedia?: boolean) => void
  update: (p: Project) => void
  remove: (id: string) => void
  duplicate: (id: string) => void
  importProject: () => void
  settings: () => void
  tools: () => void
}

type Tab = 'projects' | 'favorite' | 'archive' | 'templates' | 'learn'
const presets = ['640x360', '854x480', '1280x720', '1920x1080', '2560x1440', '3840x2160']
const ratios = ['16:9', '9:16', '1:1', '4:5', '3:2', '21:9']
function byAspect(size: string, aspect: string) {
  const [w, h] = size.split('x').map(Number)
  if (aspect === '16:9') return [w, h]
  if (aspect === '9:16') return [h, w]
  const [a, b] = aspect.split(':').map(Number)
  return a > b ? [w, Math.round((w * b) / a / 2) * 2] : [h, Math.round((h * b) / a / 2) * 2]
}

function NewProject({
  t,
  create,
  close,
  defaultName,
}: {
  t: Translator
  create: HomeProps['create']
  close: () => void
  defaultName: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [size, setSize] = useState('1920x1080')
  const [aspect, setAspect] = useState('16:9')
  const [width, setWidth] = useState(1920)
  const [height, setHeight] = useState(1080)
  useEffect(() => {
    const d = dialog.current!
    d.showModal()
    d.querySelector('input')?.select()
    return () => d.close()
  }, [])
  const [w, h] = size === 'custom' ? [width, height] : byAspect(size, aspect)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const s = makeSequence(String(form.get('sequence')).trim() || '01', w, h, Number(form.get('fps')))
    s.sampleRate = Number(form.get('rate'))
    s.background = String(form.get('bg'))
    s.minimum = Math.round(Number(form.get('duration')) * s.fps)
    const p = makeProject(String(form.get('name')).trim() || defaultName, s)
    p.description = String(form.get('description')).trim()
    create(p)
    close()
  }
  return (
    <dialog className="hm-dialog" ref={dialog} onCancel={close} aria-labelledby="new-title">
      <form onSubmit={submit}>
        <header>
          <h2 id="new-title">{t('Nuevo proyecto', 'New project')}</h2>
          <button className="icon" type="button" title={t('Cerrar', 'Close')} onClick={close}>
            <X size={17} />
          </button>
        </header>
        <label>
          {t('Nombre del proyecto', 'Project name')}
          <input data-testid="project-name" name="name" defaultValue={defaultName} maxLength={120} required />
        </label>
        <div className="hm-fields">
          <label>
            {t('Resolución', 'Resolution')}
            <select
              data-testid="resolution"
              value={size}
              onChange={(e) => {
                setWidth(w)
                setHeight(h)
                setSize(e.target.value)
              }}
            >
              {presets.map((r) => (
                <option key={r} value={r}>
                  {byAspect(r, aspect).join(' × ')}
                </option>
              ))}
              <option value="custom">{t('Personalizada', 'Custom')}</option>
            </select>
          </label>
          <label>
            {t('Fotogramas por segundo', 'Frames per second')}
            <select name="fps" data-testid="fps" defaultValue={30}>
              {[24, 25, 30, 48, 50, 60].map((n) => (
                <option value={n} key={n}>
                  {n} FPS
                </option>
              ))}
            </select>
          </label>
        </div>
        {size === 'custom' ? (
          <div className="hm-fields">
            <label>
              {t('Ancho', 'Width')}
              <input
                required
                type="number"
                min={64}
                max={3840}
                step={2}
                value={width || ''}
                onChange={(e) => setWidth(Number(e.target.value))}
              />
            </label>
            <label>
              {t('Alto', 'Height')}
              <input
                required
                type="number"
                min={64}
                max={3840}
                step={2}
                value={height || ''}
                onChange={(e) => setHeight(Number(e.target.value))}
              />
            </label>
          </div>
        ) : (
          <fieldset>
            <legend>{t('Relación de aspecto', 'Aspect ratio')}</legend>
            <div className="hm-ratios">
              {ratios.map((a) => (
                <button type="button" key={a} aria-pressed={aspect === a} onClick={() => setAspect(a)}>
                  <span
                    style={{
                      aspectRatio: a.replace(':', '/'),
                      width: a === '9:16' ? '11px' : a === '4:5' ? '14px' : '19px',
                    }}
                  ></span>
                  {a}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {w * h > 2073600 && (
          <p className="hm-note">
            {t(
              'Esta resolución puede exigir más memoria. La exportación depende del codificador disponible.',
              'High resolution can require more memory. Export depends on the available encoder.',
            )}
          </p>
        )}
        <details>
          <summary>{t('Más opciones', 'More options')}</summary>
          <div className="hm-fields">
            <label>
              {t('Secuencia', 'Sequence')}
              <input name="sequence" maxLength={80} defaultValue={t('Secuencia 01', 'Sequence 01')} />
            </label>
            <label>
              {t('Muestreo de audio', 'Audio sample rate')}
              <select name="rate" defaultValue={48000}>
                <option value={44100}>44.1 kHz</option>
                <option value={48000}>48 kHz</option>
              </select>
            </label>
            <label>
              {t('Duración mínima (s)', 'Minimum length (s)')}
              <input type="number" name="duration" min={0} max={3600} defaultValue={0} />
            </label>
            <label>
              {t('Fondo', 'Background')}
              <input type="color" name="bg" defaultValue="#10121b" />
            </label>
          </div>
          <label>
            {t('Descripción', 'Description')}
            <input name="description" maxLength={500} />
          </label>
        </details>
        <footer>
          <button type="button" onClick={close}>
            {t('Cancelar', 'Cancel')}
          </button>
          <button
            className="primary"
            type="submit"
            data-testid="create-project"
            disabled={w * h > 3840 * 2160}
          >
            {t('Crear proyecto', 'Create project')}
            <ArrowRight size={16} />
          </button>
        </footer>
        {w * h > 3840 * 2160 && (
          <p role="alert">{t('El límite es de 8 294 400 píxeles.', 'Limit of 8,294,400 pixels.')}</p>
        )}
      </form>
    </dialog>
  )
}

const previews = new Map<string, string>()
function Art({ item, hero = false }: { item: Template; hero?: boolean }) {
  const key = [item.scene, item.variant, hero].join('-')
  const [url, setUrl] = useState(previews.get(key))
  useEffect(() => {
    if (previews.has(key)) {
      setUrl(previews.get(key))
      return
    }
    const c = artwork(item.scene, hero ? 1680 : 544, hero ? 476 : 306, item.variant, hero)
    const jpg = c.toDataURL('image/jpeg', hero ? 0.94 : 0.9)
    c.width = 0
    previews.set(key, jpg)
    setUrl(jpg)
  }, [key, hero, item.scene, item.variant])
  return <img alt="" decoding="async" src={url} />
}

function Gallery({ items, t, load }: { items: Template[]; t: Translator; load: (item: Template) => void }) {
  return (
    <div className="hm-gallery">
      {items.map((item) => (
        <button
          key={item.variant}
          onClick={() => load(item)}
          className="hm-template"
          title={t('Crear con esta plantilla', 'Create from template')}
        >
          <span className="hm-cover">
            <Art item={item} />
            <span className="hm-time">{item.seconds} s</span>
            <span className="hm-tit" style={{ '--glint': item.accent } as CSSProperties}>
              {item.title}
            </span>
            <span className="hm-plus">
              <Plus size={19} />
            </span>
          </span>
          <span className="hm-desc">
            <strong>{item.label}</strong>
            <span>
              {item.width > item.height
                ? '16:9'
                : item.layout === 'portrait'
                  ? '4:5'
                  : item.width === item.height
                    ? '1:1'
                    : '9:16'}
            </span>
          </span>
        </button>
      ))}
    </div>
  )
}

function ProjectCard({
  item: p,
  home,
  active,
  menu,
}: {
  item: Project
  home: HomeProps
  active: boolean
  menu: (id: string) => void
}) {
  const { t, lang, open, remove, duplicate, update } = home
  const s = sequence(p)
  const date = new Date(p.updated).toLocaleDateString(lang, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
  function rename() {
    const value = window.prompt(t('Nombre del proyecto', 'Project name'), p.name)?.trim()
    if (value) update({ ...p, name: value.slice(0, 120), updated: Date.now() })
  }
  function del() {
    if (
      window.confirm(
        t(
          '¿Eliminar “' +
            p.name +
            '” y sus medios de este navegador? Guarda una copia completa antes de continuar.',
          'Delete “' + p.name + '” and its media from this browser? Save a full backup before continuing.',
        ),
      )
    )
      remove(p.id)
  }
  return (
    <article className="hm-project">
      <button className="hm-open" onClick={() => open(p.id)} title={p.description || p.name}>
        <span className="hm-cover">
          {p.thumb ? <img src={p.thumb} alt="" /> : <Clapperboard size={29} strokeWidth={1.4} />}
          <span className="hm-time">{tc(lengthOf(s), s.fps)}</span>
        </span>
        <span className="hm-meta">
          <strong>{p.name}</strong>
          <span>
            {s.width} × {s.height} · {s.fps} fps
          </span>
          <span>{date}</span>
        </span>
      </button>
      <div className="hm-act">
        <button
          className="icon"
          aria-pressed={p.favorite}
          title={t('Favorito', 'Favorite')}
          onClick={() => update({ ...p, favorite: !p.favorite })}
        >
          <Star size={16} fill={p.favorite ? 'currentColor' : 'none'} />
        </button>
        <button
          className="icon"
          aria-expanded={active}
          title={t('Más acciones', 'More actions')}
          onClick={() => menu(active ? '' : p.id)}
        >
          <Ellipsis size={19} />
        </button>
      </div>
      {active && (
        <div className="hm-menu" onClick={() => menu('')}>
          <button onClick={rename}>
            <Pencil size={15} />
            {t('Renombrar', 'Rename')}
          </button>
          <button onClick={() => duplicate(p.id)}>
            <Copy size={15} />
            {t('Duplicar', 'Duplicate')}
          </button>
          <button onClick={() => update({ ...p, archived: !p.archived })}>
            {p.archived ? <ArchiveRestore size={15} /> : <Archive size={15} />}
            {p.archived ? t('Restaurar', 'Restore') : t('Archivar', 'Archive')}
          </button>
          <button className="hm-danger" onClick={del}>
            <Trash2 size={15} />
            {t('Eliminar', 'Delete')}
          </button>
        </div>
      )}
    </article>
  )
}

function Classroom({ home, load }: { home: HomeProps; load: (item: Template) => void }) {
  const { t, lang } = home
  const list = lessons(t)
  const [current, setCurrent] = useState(0)
  const row = list[current]
  const [done, setDone] = useState<number[]>(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('motion.lessons') || '[]')
      return Array.isArray(stored) ? list.map((_, i) => i).filter((i) => stored.includes(i)) : []
    } catch {
      return []
    }
  })
  function mark() {
    const next = done.includes(current) ? done.filter((i) => i !== current) : [...done, current]
    setDone(next)
    try {
      localStorage.setItem('motion.lessons', JSON.stringify(next))
    } catch {
      /* Optional progress preference. */
    }
  }
  return (
    <div className="hm-learn">
      <div>
        <h3>
          {t('Lecciones', 'Lessons')}{' '}
          <span>
            {done.length} / {list.length}
          </span>
        </h3>
        <nav>
          {list.map((l, i) => (
            <button key={i} onClick={() => setCurrent(i)} aria-current={i === current ? 'step' : undefined}>
              <small>{String(i + 1).padStart(2, '0')}</small>
              {l.title}
              {done.includes(i) && <Check size={13} />}
            </button>
          ))}
        </nav>
      </div>
      <article key={lang + current}>
        <small>
          {t('LECCIÓN ', 'LESSON ')}
          {String(current + 1).padStart(2, '0')}
        </small>
        <h2>{row.title}</h2>
        <strong>{row.goal}</strong>
        <p>{row.explanation}</p>
        <h3>{t('Paso a paso', 'Step by step')}</h3>
        <ol>
          {row.steps.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
        <h3>{t('Ejercicio', 'Exercise')}</h3>
        <p>{row.practice}</p>
        <button className="primary" onClick={() => load(demoTemplate(t))}>
          <Play size={14} />
          {t('Practicar en una copia de Umbral', 'Practice in a copy of Threshold')}
        </button>
        <footer>
          <button aria-pressed={done.includes(current)} onClick={mark}>
            <Check size={15} />
            {done.includes(current)
              ? t('Completada', 'Completed')
              : t('Marcar como completada', 'Mark complete')}
          </button>
          {current + 1 < list.length && (
            <button onClick={() => setCurrent(current + 1)}>
              {t('Siguiente', 'Next')}
              <ArrowRight size={16} />
            </button>
          )}
        </footer>
      </article>
    </div>
  )
}

export function Home(home: HomeProps) {
  const { t, projects, create, settings, tools, importProject, lang } = home
  const [tab, setTab] = useState<Tab>('projects')
  const [search, setSearch] = useState('')
  const [grid, setGrid] = useState(true)
  const [add, setAdd] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [menu, showMenu] = useState('')
  const [sort, setSort] = useState('recent')
  const main = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!menu) return
    const esc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') showMenu('')
    }
    const outside = (event: MouseEvent) => {
      if (!(event.target as HTMLElement).closest('.hm-act, .hm-menu')) showMenu('')
    }
    document.addEventListener('keydown', esc)
    document.addEventListener('click', outside)
    return () => {
      document.removeEventListener('keydown', esc)
      document.removeEventListener('click', outside)
    }
  }, [menu])
  function go(next: Tab) {
    setSearch('')
    setTab(next)
    showMenu('')
    main.current?.scrollTo(0, 0)
  }
  const items = templates(t)
  const demo = demoTemplate(t)
  const defaultName = t('Proyecto ', 'Project ') + String(projects.length + 1).padStart(2, '0')
  const tabs = [
    ['projects', Folder, t('Proyectos', 'Projects')],
    ['favorite', Star, t('Favoritos', 'Favorites')],
    ['archive', Archive, t('Archivados', 'Archived')],
    ['templates', LayoutGrid, t('Plantillas', 'Templates')],
    ['learn', BookOpen, t('Aprender', 'Learn')],
  ] as const
  const eligible = projects.filter((p) =>
    tab === 'archive' ? p.archived : !p.archived && (tab !== 'favorite' || p.favorite),
  )
  const results = eligible
    .filter((p) =>
      (p.name + ' ' + p.description).toLocaleLowerCase().includes(search.toLocaleLowerCase().trim()),
    )
    .sort((a, b) =>
      sort === 'recent'
        ? b.updated - a.updated
        : sort === 'name'
          ? a.name.localeCompare(b.name)
          : b.created - a.created,
    )
  const projectView = tab === 'projects' || tab === 'archive' || tab === 'favorite'
  const first = tab === 'projects' && !eligible.length
  async function load(item: Template) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const { project, files } = await buildTemplate(item, lang, t)
      const existing = projects.filter((p) => p.name.startsWith(project.name)).length
      if (existing) project.name += ' ' + (existing + 1)
      await create(project, files)
    } catch (e) {
      setError(
        t('No se pudo crear el ejemplo. ', 'Could not build the example. ') +
          (e instanceof Error ? e.message : ''),
      )
    } finally {
      setBusy(false)
    }
  }
  function importMedia() {
    create(makeProject(defaultName), undefined, true)
  }
  const refDemo = (
    <section className="hm-feature">
      <Art hero item={demo} />
      <div>
        <small>
          <span />
          {t('PROYECTO DE EJEMPLO', 'SAMPLE PROJECT')}
        </small>
        <h2>{t('Umbral', 'Threshold')}</h2>
        <p>
          {t(
            'Explora el montaje, las capas y la mezcla de audio en una secuencia editable.',
            'Explore cuts, layers and audio mixing in an editable sequence.',
          )}
        </p>
        <button data-testid="demo-project" onClick={() => load(demo)}>
          <Play size={14} fill="currentColor" />
          {t('Abrir demo', 'Open demo')}
        </button>
      </div>
      <span className="hm-stats">00:08 &nbsp; / &nbsp; 720p &nbsp; / &nbsp; 30 FPS</span>
    </section>
  )
  return (
    <div className="hm">
      <aside>
        <div className="hm-brand">
          <img width="32" height="32" src="./logo.svg" alt="" />
          <b>Motion Studio</b>
        </div>
        <nav>
          {tabs.map(([id, Icon, label], i) => (
            <button
              key={id}
              title={label}
              className={i === 3 ? 'hm-next' : ''}
              aria-current={tab === id ? 'page' : undefined}
              onClick={() => go(id)}
            >
              <Icon size={17} />
              <span>{label}</span>
            </button>
          ))}
          <button onClick={tools} title={t('Herramientas', 'Media Tools')}>
            <Repeat2 size={17} />
            <span>{t('Herramientas', 'Media Tools')}</span>
          </button>
        </nav>
        <div className="hm-bottom">
          <button onClick={settings} title={t('Ajustes', 'Settings')}>
            <Settings2 size={17} />
            <span>{t('Ajustes', 'Settings')}</span>
          </button>
          <span className="hm-local">
            <HardDrive size={16} />
            <span>{t('En este dispositivo', 'On this device')}</span>
          </span>
        </div>
      </aside>
      <main ref={main}>
        <div className="hm-inner">
          <header className="hm-header">
            <h1>{tabs.find(([key]) => key === tab)?.[2]}</h1>
            <div>
              <button
                onClick={importProject}
                title={t('Abrir archivo .motionstudio', 'Open .motionstudio file')}
              >
                <FolderOpen size={16} />
                {t('Abrir proyecto', 'Open project')}
              </button>
              <button className="primary" data-testid="new-project" onClick={() => setAdd(true)}>
                <Plus size={17} />
                {t('Nuevo proyecto', 'New project')}
              </button>
            </div>
          </header>
          {error && (
            <p role="alert" className="hm-danger">
              {error}
            </p>
          )}
          {(first || tab === 'templates') && refDemo}
          {tab === 'projects' && (
            <div className="hm-quick">
              <button onClick={importMedia}>
                <Upload size={17} />
                {t('Importar medios', 'Import media')}
                <ArrowUpRight size={15} />
              </button>
              <button onClick={tools}>
                <Repeat2 size={18} />
                {t('Convertir archivos', 'Convert files')}
                <ArrowUpRight size={15} />
              </button>
              {first ? (
                <button onClick={() => go('learn')}>
                  <BookOpen size={18} />
                  {t('Aprender a editar', 'Learn to edit')}
                  <ChevronRight size={16} />
                </button>
              ) : (
                <button data-testid="demo-project" onClick={() => load(demo)}>
                  <Play size={16} />
                  {t('Abrir demo', 'Open demo')}
                  <ArrowUpRight size={15} />
                </button>
              )}
            </div>
          )}
          {projectView && !first && (
            <section className="hm-saved">
              <div className="hm-heading">
                <h2>
                  {tab === 'projects' ? t('Recientes', 'Recent') : t('Proyectos', 'Projects')}{' '}
                  <span>{results.length}</span>
                </h2>
                {eligible.length > 0 && (
                  <div className="hm-filters">
                    <label>
                      <Search size={15} />
                      <input
                        value={search}
                        type="search"
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder={t('Buscar proyectos', 'Search projects')}
                      />
                    </label>
                    <select
                      aria-label={t('Ordenar', 'Sort')}
                      value={sort}
                      onChange={(e) => setSort(e.target.value)}
                    >
                      <option value="recent">{t('Modificación', 'Modified')}</option>
                      <option value="created">{t('Creación', 'Created')}</option>
                      <option value="name">{t('Nombre', 'Name')}</option>
                    </select>
                    <button
                      className="icon"
                      title={t('Cuadrícula', 'Grid')}
                      onClick={() => setGrid(true)}
                      aria-pressed={grid}
                    >
                      <LayoutGrid size={16} />
                    </button>
                    <button
                      className="icon"
                      title={t('Lista', 'List')}
                      onClick={() => setGrid(false)}
                      aria-pressed={!grid}
                    >
                      <List size={17} />
                    </button>
                  </div>
                )}
              </div>
              <div className={grid ? 'hm-gallery' : 'hm-list'}>
                {results.map((p) => (
                  <ProjectCard key={p.id} home={home} item={p} active={menu === p.id} menu={showMenu} />
                ))}
              </div>
              {!results.length && (
                <div className="hm-empty">
                  <FolderClosed size={32} />
                  <p>
                    {search
                      ? t('No hay coincidencias.', 'No matches.')
                      : t('Esta carpeta está vacía.', 'This folder is empty.')}
                  </p>
                </div>
              )}
            </section>
          )}
          {(tab === 'projects' || tab === 'templates') && (
            <section>
              <div className="hm-heading">
                <h2>
                  {tab === 'templates'
                    ? t('Todas las plantillas', 'All templates')
                    : t('Plantillas', 'Templates')}
                </h2>
                {tab === 'projects' && (
                  <button onClick={() => go('templates')}>
                    {t('Ver todas', 'View all')}
                    <ArrowRight size={15} />
                  </button>
                )}
              </div>
              <Gallery items={tab === 'templates' ? items : items.slice(0, 4)} t={t} load={load} />
            </section>
          )}
          {tab === 'learn' && <Classroom home={home} load={load} />}
          <footer className="hm-footer">
            <Video size={15} />
            <span>Create without limits. Edit without installations.</span>
            <span>Motion Studio 1.0.0</span>
          </footer>
        </div>
      </main>
      {add && <NewProject create={create} close={() => setAdd(false)} t={t} defaultName={defaultName} />}
      {busy && (
        <div className="hm-busy" role="status">
          <LoaderCircle size={22} />
          {t('Preparando tu secuencia…', 'Preparing your sequence…')}
        </div>
      )}
    </div>
  )
}
