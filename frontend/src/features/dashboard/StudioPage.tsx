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

const TABS = ['Canal', 'Apariencia', 'Promoción', 'Álbumes', 'Videos', 'Fotos', 'Destacados', 'Clientes', 'Citas'] as const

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
  const [tab, setTab] = useState<(typeof TABS)[number]>('Apariencia')
  const handle = user?.handle ?? null
  const me = useAsync(() => (handle ? api.get<Creator>('/creators/me/') : Promise.resolve(null)), [handle])

  if (loading) return <Skeleton className="m-6 h-64" />
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== 'creator') return <div className="mx-auto max-w-xl p-6 md:p-10"><h1 className="font-display text-3xl font-bold">Acceso para creadoras</h1><p className="mt-3 text-sm leading-6 text-muted">Tu cuenta es de fan. La administración debe asignarte el rol de creadora antes de que puedas configurar un canal.</p></div>
  if (!handle) return <CreateProfile onDone={refresh} />

  return (
    <div className="p-4 sm:p-6 md:p-10">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="font-display text-2xl font-bold sm:text-3xl">Mi estudio</h1>
        <a href={`/c/${handle}`} className="text-sm text-muted underline underline-offset-4 hover:text-ink">Ver mi perfil público</a>
      </div>
      <div className="mt-5 max-w-2xl"><CoinValueInfo creatorOnly /></div>
      <div role="tablist" aria-label="Secciones del estudio" className="-mx-4 mt-6 flex snap-x gap-1 overflow-x-auto border-b border-line px-4 sm:-mx-6 sm:px-6 md:mx-0 md:px-0">
        {TABS.filter((t) => t !== 'Promoción' || me.data?.promotions_enabled).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`-mb-px min-h-12 shrink-0 snap-start whitespace-nowrap border-b-2 px-4 text-sm font-medium ${tab === t ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-ink'}`}>
            {t}
          </button>
        ))}
      </div>
      <div className="mt-6 sm:mt-8">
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
