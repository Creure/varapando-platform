import { useSearchParams, Link } from 'react-router-dom'
import { ErrorNote, Skeleton } from '../../components/ui/EmptyState'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { Creator, Paginated } from '../../services/types'
import { themeStyle } from '../../theme/theme'
import { formatCredits } from '../../utils/format'
import { AdCarousel } from '../../components/ads/AdCarousel'
import { CurrencyMark } from '../../components/ui/CurrencyMark'

function normalize(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

export function ExplorePage() {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const { data, error, loading } = useAsync(
    () => api.get<Paginated<Creator>>(`/creators/?search=${encodeURIComponent(query)}`),
    [query],
  )
  const creators = data?.results ?? []
  const filtered = creators.filter((creator) => normalize(`${creator.display_name} ${creator.handle} ${creator.bio}`).includes(normalize(query)))
  const visible = query ? filtered : [...filtered].sort((a, b) => b.subscriber_count - a.subscriber_count)

  return (
    <div className="min-h-full bg-bg text-ink">
      <section className="border-b border-line bg-[radial-gradient(ellipse_at_80%_0%,color-mix(in_oklab,var(--accent)_16%,transparent),transparent_42%)]">
        <div className="mx-auto max-w-[1500px] px-5 pb-7 pt-8 sm:px-8 sm:pb-9">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">VaRapando · Descubrir</p>
              <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">Encuentra tu próxima comunidad</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-muted sm:text-base">Canales, publicaciones y contenido exclusivo de las creadoras que sigues.</p>
            </div>
            <div className="flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-2 text-xs text-muted">
              <span className="size-2 rounded-full bg-accent" /> {creators.length} canales disponibles
            </div>
          </div>
          <div className="mt-6 flex gap-2 overflow-x-auto pb-1" aria-label="Secciones">
            <span className="shrink-0 rounded-full bg-ink px-4 py-2 text-xs font-semibold text-bg">Para ti</span>
            <span className="shrink-0 rounded-full border border-line bg-surface px-4 py-2 text-xs font-medium text-muted">Creadoras</span>
            <span className="shrink-0 rounded-full border border-line bg-surface px-4 py-2 text-xs font-medium text-muted">Canales populares</span>
            {query && <button onClick={() => setParams({}, { replace: true })} className="shrink-0 rounded-full border border-line bg-surface px-4 py-2 text-xs font-medium text-accent">Borrar búsqueda: {query} ×</button>}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1500px]"><AdCarousel /></div>

      <section className="mx-auto max-w-[1500px] px-5 py-7 sm:px-8 sm:py-9">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">{query ? 'Resultados de búsqueda' : 'Selección para ti'}</p>
            <h2 className="mt-1 font-display text-2xl font-bold">{query ? `Canales para “${query}”` : 'Creadoras populares'}</h2>
          </div>
          {visible.length > 0 && <span className="text-sm text-muted">{visible.length} canales</span>}
        </div>

        {loading && <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-72 rounded-2xl" />)}</div>}
        {error && <ErrorNote message={error} />}
        {!loading && !error && visible.length > 0 && (
          <div className="grid gap-x-5 gap-y-8 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((creator) => {
              const from = creator.tiers.length ? Math.min(...creator.tiers.map((tier) => tier.price_credits)) : null
              return (
                <Link key={creator.handle} to={`/c/${creator.handle}`} data-themed style={themeStyle(creator.theme)} className="group min-w-0 text-ink">
                  <div className="relative aspect-video overflow-hidden rounded-2xl bg-surface" style={creator.banner ? { backgroundImage: `linear-gradient(0deg,rgba(0,0,0,.2),transparent 65%),url(${creator.banner})`, backgroundSize: 'cover', backgroundPosition: 'center 25%' } : { background: 'radial-gradient(ellipse at 75% 20%,color-mix(in oklab,var(--accent) 55%,transparent),transparent 42%),linear-gradient(125deg,var(--surface),var(--bg))' }}>
                    <span className="absolute bottom-3 right-3 rounded-md bg-black/75 px-2 py-1 text-[11px] font-medium text-white backdrop-blur">{creator.subscriber_count.toLocaleString('es')} miembros</span>
                    <span className="absolute right-3 top-3 rounded-full border border-white/20 bg-black/30 px-2.5 py-1 text-[11px] font-medium text-white opacity-0 backdrop-blur transition group-hover:opacity-100">Ver canal ↗</span>
                  </div>
                  <div className="flex gap-3 pt-3">
                    {creator.avatar ? <img src={creator.avatar} alt="" loading="lazy" className="size-11 shrink-0 rounded-full bg-surface object-cover" /> : <span className="grid size-11 shrink-0 place-items-center rounded-full bg-surface font-display text-lg font-bold" style={{ color: 'var(--accent)' }}>{creator.display_name.slice(0, 1)}</span>}
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-display text-lg font-bold leading-6 group-hover:text-accent">{creator.display_name}{creator.is_verified && <span className="ml-1.5 text-sm text-accent" title="Perfil verificado">✓</span>}</h3>
                      <p className="mt-0.5 text-xs text-muted">@{creator.handle} · {creator.subscriber_count.toLocaleString('es')} miembros</p>
                      <p className="mt-2 line-clamp-2 text-sm leading-5 text-muted">{creator.bio || 'Conoce su canal y descubre sus publicaciones.'}</p>
                      <div className="mt-3 inline-flex items-center gap-1 text-sm font-semibold">{from ? <><CurrencyMark className="size-4" /> Desde {formatCredits(from)}</> : 'Ver publicaciones'}<span aria-hidden="true" className="ml-1 text-accent">→</span></div>
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        )}

        {!loading && !error && visible.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line bg-surface/50 px-6 py-14 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-full bg-surface text-xl text-muted">⌕</span>
            <h3 className="mt-4 font-display text-xl font-bold">{query ? 'No encontramos ese canal' : 'Todavía no hay canales publicados'}</h3>
            <p className="mt-2 text-sm text-muted">{query ? 'Prueba otra búsqueda desde la barra superior.' : 'Vuelve pronto para descubrir nuevas creadoras.'}</p>
            {query && <button onClick={() => setParams({}, { replace: true })} className="mt-4 text-sm font-semibold text-accent">Ver todos los canales</button>}
          </div>
        )}
      </section>
    </div>
  )
}
