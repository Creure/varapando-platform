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
  const filtered = creators.filter((creator) =>
    normalize(`${creator.display_name} ${creator.handle} ${creator.bio}`).includes(normalize(query)),
  )
  const visible = query ? filtered : [...filtered].sort((a, b) => b.subscriber_count - a.subscriber_count)

  return (
    <div className="min-h-full bg-bg text-ink">
      <section className="relative overflow-hidden border-b border-line bg-[radial-gradient(ellipse_at_top_right,color-mix(in_oklab,var(--accent)_18%,transparent),transparent_55%)]">
        <div className="mx-auto max-w-6xl px-5 pb-12 pt-12 sm:px-8 sm:pb-16 sm:pt-16">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1.5 text-xs font-medium text-muted">
              <span className="size-1.5 rounded-full bg-accent" /> Perfiles de creadoras
            </span>
            <h1 className="mt-5 font-display text-4xl font-bold tracking-tight sm:text-6xl">Encuentra a quien quieres seguir.</h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-muted sm:text-lg">Explora sus perfiles, conoce su contenido y encuentra la comunidad que va contigo.</p>
          </div>

          <label className="mt-8 flex max-w-2xl items-center gap-3 rounded-2xl border border-line bg-surface p-2 pl-4 shadow-2xl shadow-black/10 focus-within:border-accent/70">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5 shrink-0 text-muted"><circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.7"/><path d="m16 16 4.2 4.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>
            <input
              aria-label="Buscar creadora"
              value={query}
              onChange={(event) => setParams(event.target.value ? { q: event.target.value } : {}, { replace: true })}
              placeholder="Busca por nombre, usuario o tema..."
              className="min-w-0 flex-1 bg-transparent py-3 text-sm text-ink outline-none placeholder:text-muted sm:text-base"
            />
            {query && <button onClick={() => setParams({}, { replace: true })} className="rounded-xl px-3 py-2 text-sm text-muted hover:bg-bg hover:text-ink">Limpiar</button>}
          </label>
          <p className="mt-3 text-xs text-muted">{query ? `${filtered.length} perfiles encontrados` : `${creators.length} perfiles para descubrir`}</p>
        </div>
      </section>

      <AdCarousel />

      <section className="mx-auto max-w-6xl px-5 py-9 sm:px-8 sm:py-12">
        <div className="mb-5 flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">{query ? 'Resultados de busqueda' : 'Explorar'}</p>
            <h2 className="mt-1 font-display text-2xl font-bold">{query ? `Perfiles para "${query}"` : 'Creadoras para descubrir'}</h2>
          </div>
          {visible.length > 0 && <span className="text-sm text-muted">{visible.length} perfiles</span>}
        </div>

        {loading && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-72 rounded-2xl" />)}</div>}
        {error && <ErrorNote message={error} />}
        {!loading && !error && visible.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((creator) => {
              const from = creator.tiers.length ? Math.min(...creator.tiers.map((tier) => tier.price_credits)) : null
              return (
                <Link
                  key={creator.handle}
                  to={`/c/${creator.handle}`}
                  data-themed
                  style={themeStyle(creator.theme)}
                  className="group overflow-hidden rounded-2xl border border-line bg-bg text-ink transition duration-200 hover:-translate-y-1 hover:border-accent/60 hover:shadow-xl hover:shadow-black/15"
                >
                  <div className="relative h-32 overflow-hidden" style={creator.banner ? { backgroundImage: `linear-gradient(0deg,var(--bg),transparent 75%),url(${creator.banner})`, backgroundSize: 'cover', backgroundPosition: 'center' } : { background: 'linear-gradient(135deg,var(--accent),var(--surface) 68%,var(--bg))' }}>
                    <span className="absolute right-4 top-4 rounded-full border border-white/20 bg-black/20 px-3 py-1 text-xs text-white/90 backdrop-blur">Ver perfil <span aria-hidden="true">↗</span></span>
                  </div>
                  <div className="px-5 pb-5">
                    <div className="-mt-9 flex items-end justify-between gap-3">
                      {creator.avatar ? <img src={creator.avatar} alt="" className="size-[4.5rem] rounded-2xl border-4 border-bg bg-surface object-cover shadow-lg" /> : <div className="grid size-[4.5rem] place-items-center rounded-2xl border-4 border-bg bg-surface font-display text-2xl font-bold shadow-lg" style={{ color: 'var(--accent)' }}>{creator.display_name.slice(0, 1)}</div>}
                      <span className="mb-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-muted">{creator.subscriber_count} miembros</span>
                    </div>
                    <h3 className="mt-3 truncate font-display text-xl font-bold">{creator.display_name}{creator.is_verified && <span className="ml-2 text-sm text-accent" title="Perfil verificado">✓</span>}</h3>
                    <p className="text-sm text-muted">@{creator.handle}</p>
                    <p className="mt-3 line-clamp-2 min-h-10 text-sm leading-5 text-muted">{creator.bio || 'Conoce el contenido de su perfil y sus publicaciones.'}</p>
                    <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
                      <span className="inline-flex items-center gap-1 text-sm font-semibold">{from ? <><CurrencyMark className="size-4" />Desde {formatCredits(from)}</> : 'Ver perfil'}</span>
                      <span aria-hidden="true" className="grid size-8 place-items-center rounded-full border border-line text-muted transition group-hover:border-accent group-hover:bg-accent group-hover:text-on-accent">→</span>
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
            <h3 className="mt-4 font-display text-xl font-bold">{query ? 'No encontramos ese perfil' : 'Aún no hay perfiles publicados'}</h3>
            <p className="mt-2 text-sm text-muted">{query ? 'Prueba con otro nombre, usuario o palabra clave.' : 'Vuelve pronto para descubrir nuevas creadoras.'}</p>
            {query && <button onClick={() => setParams({}, { replace: true })} className="mt-4 text-sm font-semibold text-accent">Ver todas las creadoras</button>}
          </div>
        )}
      </section>
    </div>
  )
}
