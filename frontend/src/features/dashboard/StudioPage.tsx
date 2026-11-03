import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { ErrorNote, Skeleton } from '../../components/ui/EmptyState'
import { Input } from '../../components/ui/Input'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { Creator } from '../../services/types'
import { ThemeEditor } from '../creator-profile/ThemeEditor'
import { FeaturedManager } from './FeaturedManager'
import { VideosTab } from './VideosTab'
import { PhotosTab } from './PhotosTab'
import { ChannelSettings } from './ChannelSettings'
import { ClientsManager } from './ClientsManager'
import { AlbumManager } from './AlbumManager'
import { PromotionManager } from './PromotionManager'
import { CoinValueInfo } from '../../components/ui/CoinValueInfo'
import { AppointmentsManager } from './AppointmentsManager'

const TABS = ['Inicio', 'Canal', 'Apariencia', 'Promoción', 'Álbumes', 'Videos', 'Fotos', 'Destacados', 'Clientes', 'Citas'] as const
type StudioAction = { tab: (typeof TABS)[number]; title: string; description: string; icon: 'photo' | 'video' | 'channel' | 'appearance' }

const STUDIO_ACTIONS: StudioAction[] = [
  { tab: 'Fotos', title: 'Publicar una foto', description: 'Sube una imagen y decide quién puede verla.', icon: 'photo' },
  { tab: 'Videos', title: 'Publicar un video', description: 'Comparte una nueva publicación con tu comunidad.', icon: 'video' },
  { tab: 'Canal', title: 'Editar mi canal', description: 'Actualiza tu presentación y opciones de acceso.', icon: 'channel' },
  { tab: 'Apariencia', title: 'Personalizar portada', description: 'Ajusta la imagen y el estilo de tu perfil.', icon: 'appearance' },
]

function StudioActionIcon({ name }: { name: StudioAction['icon'] }) {
  const paths = {
    photo: <><rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.5"/><path d="m5 17 4.5-4 3.2 2.5 2.8-2 3.5 3"/></>,
    video: <><rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="m10 9 5 3-5 3V9Z"/></>,
    channel: <><path d="M4 6h16M4 12h16M4 18h10"/><circle cx="18" cy="18" r="2"/></>,
    appearance: <><path d="M12 3.5a8.5 8.5 0 1 0 0 17h1.1a2.4 2.4 0 0 0 1.5-4.3 1.7 1.7 0 0 1 1-3h1.2A4.7 4.7 0 0 0 21.5 8.5 8.5 8.5 0 0 0 12 3.5Z"/><circle cx="7.7" cy="11" r=".8"/><circle cx="10.5" cy="7.8" r=".8"/><circle cx="15" cy="8" r=".8"/></>,
  }
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5"><g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</g></svg>
}

function CreateProfile({ onDone }: { onDone: () => void }) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true)
    setError(null)
    try {
      await api.post('/creators/', { handle: f.get('handle'), display_name: f.get('display_name') })
      onDone()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit} className="mx-auto max-w-md space-y-4 p-6 md:p-10">
      <h1 className="font-display text-3xl font-bold">Crea tu perfil</h1>
      <p className="text-sm text-muted">Después podrás cambiar colores, distribución y tipografía.</p>
      <Input label="Nombre público" name="display_name" maxLength={60} required />
      <Input label="Usuario del perfil" name="handle" pattern="[a-z0-9_\-]{3,30}" hint="Minúsculas, números, guion y guion bajo. Será tu dirección: /c/tu-usuario" required />
      {error && <ErrorNote message={error} />}
      <Button type="submit" busy={busy}>Crear perfil</Button>
    </form>
  )
}

export function StudioPage() {
  const { user, loading, refresh } = useAuth()
  const [tab, setTab] = useState<(typeof TABS)[number]>('Inicio')
  const handle = user?.handle ?? null
  const me = useAsync(() => (handle ? api.get<Creator>('/creators/me/') : Promise.resolve(null)), [handle])

  if (loading) return <Skeleton className="m-6 h-64" />
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== 'creator') return <div className="mx-auto max-w-xl p-6 md:p-10"><h1 className="font-display text-3xl font-bold">Acceso para creadoras</h1><p className="mt-3 text-sm leading-6 text-muted">Tu cuenta es de fan. La administración debe asignarte el rol de creadora antes de que puedas configurar un canal.</p></div>
  if (!handle) return <CreateProfile onDone={refresh} />

  return (
    <div className="mx-auto w-full max-w-[1440px] p-4 sm:p-6 md:p-9 xl:p-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-accent to-accent/65 text-on-accent shadow-lg shadow-accent/15"><StudioActionIcon name="channel" /></span>
          <div><p className="text-[10px] font-bold uppercase tracking-[0.2em] text-accent">Espacio de creadora</p><h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">Mi estudio</h1><p className="mt-1 hidden text-sm text-muted sm:block">Publica y administra tu canal desde un solo lugar.</p></div>
        </div>
        <Link to={`/c/${handle}`} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold transition hover:border-accent/50 hover:text-accent"><EyeIcon />Vista pública<ArrowIcon /></Link>
      </header>
      <div role="tablist" aria-label="Secciones del estudio" className="-mx-4 mt-5 flex snap-x gap-1 overflow-x-auto border-y border-line bg-bg/95 px-4 py-2 sm:-mx-6 sm:px-6 md:mx-0 md:rounded-2xl md:border md:bg-surface/55 md:p-1">
        {TABS.filter((t) => t !== 'Promoción' || me.data?.promotions_enabled).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`min-h-10 shrink-0 snap-start whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition ${tab === t ? 'bg-accent/10 text-accent shadow-sm' : 'text-muted hover:bg-bg hover:text-ink'}`}>
            {t}
          </button>
        ))}
      </div>
      <div id="studio-tab-panel" role="tabpanel" className="mt-5 sm:mt-7">
        {tab === 'Inicio' && <section className="space-y-5 sm:space-y-6">
          <div className="relative isolate overflow-hidden rounded-[1.6rem] border border-accent/20 bg-[radial-gradient(ellipse_at_85%_10%,color-mix(in_oklab,var(--accent)_18%,transparent),transparent_45%),linear-gradient(135deg,var(--surface),var(--bg))] p-5 sm:p-8">
            <div aria-hidden="true" className="absolute -right-16 -top-24 -z-10 size-64 rounded-full border border-accent/10" />
            <div aria-hidden="true" className="absolute -right-4 -top-12 -z-10 size-40 rounded-full border border-accent/10" />
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-accent">Panel de creadora</p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">¿Qué quieres crear hoy?</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Tus herramientas principales están aquí. Elige una para empezar o revisa tu canal como lo ven tus fans.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {STUDIO_ACTIONS.map(action => <button key={action.tab} type="button" onClick={() => setTab(action.tab)} className="group relative flex min-h-44 flex-col overflow-hidden rounded-2xl border border-line bg-surface p-4 text-left transition duration-200 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-lg hover:shadow-black/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent sm:p-5">
              <span aria-hidden="true" className="absolute -right-7 -top-7 size-24 rounded-full bg-accent/0 transition duration-300 group-hover:bg-accent/5" />
              <span className="relative flex w-full items-center justify-between">
                <span className="grid size-11 place-items-center rounded-xl border border-accent/15 bg-accent/10 text-accent"><StudioActionIcon name={action.icon} /></span>
                <span aria-hidden="true" className="grid size-9 place-items-center rounded-full text-muted transition group-hover:translate-x-0.5 group-hover:text-accent"><ArrowIcon /></span>
              </span>
              <span className="relative mt-auto pt-6 font-display text-lg font-bold">{action.title}</span>
              <span className="relative mt-1 block text-sm leading-5 text-muted">{action.description}</span>
            </button>)}
          </div>
          <Link to={`/c/${handle}`} className="group flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface/70 p-4 transition hover:border-accent/35 hover:bg-surface sm:p-5">
            <span className="flex min-w-0 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-bg text-muted"><EyeIcon /></span><span className="min-w-0"><span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-muted">Tu perfil público</span><span className="mt-1 block truncate text-sm font-semibold">varapando.xyz/c/{handle}</span></span></span>
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-accent">Ver canal <ArrowIcon /></span>
          </Link>
          <details className="group rounded-2xl border border-line bg-surface/60 p-4 sm:p-5">
            <summary className="flex min-h-6 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold marker:hidden"><span>Valor de la moneda</span><span className="text-xs font-medium text-muted group-open:hidden">Mostrar</span><span className="hidden text-xs font-medium text-muted group-open:inline">Ocultar</span></summary>
            <div className="mt-4 border-t border-line pt-4"><CoinValueInfo creatorOnly /></div>
          </details>
        </section>}
        {tab === 'Canal' && (me.loading ? <Skeleton className="h-64" /> : me.error ? <ErrorNote message={me.error} /> : me.data ? <ChannelSettings creator={me.data} onSaved={me.reload} /> : <Skeleton className="h-64" />)}
        {tab === 'Apariencia' && (me.loading ? <Skeleton className="h-64" /> : me.error ? <ErrorNote message={me.error} /> : me.data ? <ThemeEditor creator={me.data} onSaved={me.reload} /> : <Skeleton className="h-64" />)}
        {tab === 'Promoción' && me.data?.promotions_enabled && <PromotionManager handle={handle} />}
        {tab === 'Álbumes' && <AlbumManager handle={handle} />}
        {tab === 'Videos' && <VideosTab handle={handle} defaultVisibility={me.data?.default_video_visibility} defaultPrice={me.data?.default_video_price_credits} />}
        {tab === 'Fotos' && <PhotosTab handle={handle} />}
        {tab === 'Destacados' && <FeaturedManager handle={handle} />}
        {tab === 'Clientes' && (me.loading ? <Skeleton className="h-64" /> : me.error ? <ErrorNote message={me.error} /> : me.data ? <ClientsManager /> : <Skeleton className="h-64" />)}
        {tab === 'Citas' && <AppointmentsManager />}
      </div>
    </div>
  )
}

function EyeIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5"><path d="M2.5 12s3.4-6 9.5-6 9.5 6 9.5 6-3.4 6-9.5 6-9.5-6-9.5-6Z" stroke="currentColor" strokeWidth="1.6"/><circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.6"/></svg>
}

function ArrowIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-4"><path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
}
