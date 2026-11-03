import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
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
    <div className="p-4 sm:p-6 md:p-10">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div><h1 className="font-display text-2xl font-bold sm:text-3xl">Mi estudio</h1><p className="mt-1 text-sm text-muted">Publica contenido y administra tu canal desde un solo lugar.</p></div>
        <a href={`/c/${handle}`} className="text-sm text-muted underline underline-offset-4 hover:text-ink">Ver mi perfil público</a>
      </div>
      <div role="tablist" aria-label="Secciones del estudio" className="-mx-4 mt-6 flex snap-x gap-1 overflow-x-auto border-b border-line px-4 sm:-mx-6 sm:px-6 md:mx-0 md:px-0">
        {TABS.filter((t) => t !== 'Promoción' || me.data?.promotions_enabled).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`-mb-px min-h-12 shrink-0 snap-start whitespace-nowrap border-b-2 px-4 text-sm font-medium ${tab === t ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink'}`}>
            {t}
          </button>
        ))}
      </div>
      <div className="mt-6 sm:mt-8">
        {tab === 'Inicio' && <section className="space-y-5">
          <div className="rounded-2xl border border-accent/25 bg-gradient-to-br from-accent/10 via-surface to-surface p-5 sm:p-7">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Panel de creadora</p>
            <h2 className="mt-2 font-display text-2xl font-bold sm:text-3xl">¿Qué quieres hacer hoy?</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Publica contenido o personaliza tu canal para tus fans.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { tab: 'Fotos' as const, title: 'Publicar una foto', description: 'Sube una imagen y elige quién podrá verla.', mark: '▧' },
              { tab: 'Videos' as const, title: 'Publicar un video', description: 'Comparte un video nuevo con tu comunidad.', mark: '▶' },
              { tab: 'Canal' as const, title: 'Editar mi canal', description: 'Actualiza tu presentación y opciones.', mark: '☰' },
              { tab: 'Apariencia' as const, title: 'Personalizar portada', description: 'Ajusta la portada y la imagen de perfil.', mark: '✦' },
            ].map(action => <button key={action.tab} type="button" onClick={() => setTab(action.tab)} className="min-h-40 rounded-2xl border border-line bg-surface p-4 text-left transition hover:-translate-y-0.5 hover:border-accent/50 hover:bg-surface/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent">
              <span aria-hidden="true" className="grid size-10 place-items-center rounded-xl bg-accent/10 text-xl font-bold text-accent">{action.mark}</span>
              <span className="mt-4 block font-display text-lg font-bold">{action.title}</span>
              <span className="mt-1 block text-sm leading-5 text-muted">{action.description}</span>
            </button>)}
          </div>
          <a href={`/c/${handle}`} className="block rounded-2xl border border-line bg-surface p-4 transition hover:border-accent/40"><span className="text-xs font-semibold uppercase tracking-wide text-muted">Vista pública</span><span className="mt-1 block font-semibold">varapando.xyz/c/{handle}</span><span className="mt-2 block text-sm text-accent">Ver cómo lo ven tus fans -&gt;</span></a>
          <details className="rounded-2xl border border-line bg-surface p-4">
            <summary className="cursor-pointer text-sm font-semibold">Ver el valor de la moneda</summary>
            <div className="mt-3"><CoinValueInfo creatorOnly /></div>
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
