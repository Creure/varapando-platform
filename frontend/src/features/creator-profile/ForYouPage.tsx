import { useCallback, useEffect, useRef, useState, type UIEvent } from 'react'
import { Link } from 'react-router-dom'
import { ChannelFeedPost } from './MobileChannelFeed'
import { api } from '../../services/api'
import type { ForYouEntry, ForYouFeedPage } from '../../services/types'

export function ForYouPage() {
  const [items, setItems] = useState<ForYouEntry[]>([])
  const [count, setCount] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [moreError, setMoreError] = useState('')
  const [hasMore, setHasMore] = useState(false)
  const feedRef = useRef<HTMLDivElement>(null)
  const inFlight = useRef(false)
  const nextPage = useRef(1)

  const loadPage = useCallback(async (page: number, replace = false) => {
    if (inFlight.current) return
    inFlight.current = true
    if (replace) {
      setLoading(true)
      setError('')
      setMoreError('')
    } else {
      setLoadingMore(true)
      setMoreError('')
    }
    try {
      const result = await api.get<ForYouFeedPage>(`/for-you/?page=${page}`)
      const unlocked = result.results.filter(entry => !entry.item.locked)
      setItems(current => replace ? unlocked : [...current, ...unlocked])
      setCount(result.count)
      setHasMore(Boolean(result.next))
      nextPage.current = page + 1
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'No se pudo cargar el contenido.'
      if (replace) setError(message)
      else setMoreError(message)
    } finally {
      inFlight.current = false
      setLoading(false)
      setLoadingMore(false)
    }
  }, [])

  useEffect(() => { void loadPage(1, true) }, [loadPage])

  function handleScroll(event: UIEvent<HTMLDivElement>) {
    const node = event.currentTarget
    const nearEnd = node.scrollHeight - node.scrollTop - node.clientHeight < node.clientHeight * 1.5
    if (nearEnd && hasMore && !loadingMore && !moreError) void loadPage(nextPage.current)
  }

  return <div className="mx-auto w-full max-w-[1440px] px-4 pb-6 pt-5 sm:px-7 sm:pt-7 lg:px-10">
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-5 sm:pb-6">
      <div className="flex items-start gap-3.5">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-accent/20 bg-accent/10 text-accent"><PlayIcon /></span>
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-accent">Tu espacio</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight sm:text-4xl">Para ti</h1>
          <p className="mt-1 max-w-xl text-sm leading-6 text-muted">Fotos y videos de tus canales, ordenados para que sigas donde lo dejaste.</p>
        </div>
      </div>
      {count !== null && <div className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3.5 py-2 text-xs font-medium text-muted"><span className="size-2 rounded-full bg-emerald-400" />{count.toLocaleString('es')} publicaciones disponibles</div>}
    </header>

    <div className="mx-auto mt-5 grid max-w-[840px] gap-6 lg:mt-7 lg:grid-cols-[minmax(220px,1fr)_minmax(280px,420px)] lg:items-start lg:gap-6">
      <aside className="hidden self-start rounded-2xl border border-line bg-surface/60 p-5 lg:block">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Tu biblioteca</p>
        <h2 className="mt-2 font-display text-xl font-bold">Solo contenido disponible</h2>
        <p className="mt-2 text-sm leading-6 text-muted">Aquí aparecen las publicaciones públicas, las incluidas en tus membresías y las que ya desbloqueaste.</p>
        <Link to="/" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-bg px-4 py-2.5 text-sm font-semibold transition hover:border-accent/50 hover:text-accent">Descubrir canales <span aria-hidden="true">→</span></Link>
      </aside>

      <section aria-label="Feed Para ti" className="min-w-0">
        <div ref={feedRef} onScroll={handleScroll} className="h-[calc(100svh-15rem)] min-h-[28rem] max-h-[56rem] snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-[1.4rem] border border-line bg-black shadow-2xl shadow-black/20 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:h-[calc(100vh-14rem)]">
          {loading && <div className="grid h-full min-h-[28rem] place-items-center bg-gradient-to-b from-surface to-bg p-6 text-center"><div><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent/10 text-accent"><PlayIcon /></span><p className="mt-4 text-sm font-medium">Preparando tu feed…</p><p className="mt-1 text-xs text-muted">Buscando publicaciones disponibles para ti.</p></div></div>}
          {!loading && error && <div className="grid h-full min-h-[28rem] place-items-center p-6 text-center"><div><p className="font-semibold">No pudimos cargar tu feed</p><p className="mt-2 text-sm text-muted">{error}</p><button type="button" onClick={() => void loadPage(1, true)} className="mt-4 min-h-11 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent">Intentar de nuevo</button></div></div>}
          {!loading && !error && items.length === 0 && <div className="grid h-full min-h-[28rem] place-items-center bg-gradient-to-b from-surface to-bg p-6 text-center"><div><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent/10 text-accent"><PlayIcon /></span><h2 className="mt-4 font-display text-xl font-bold">Tu feed está listo para empezar</h2><p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted">Aquí verás publicaciones públicas y contenido incluido en tus membresías o compras. Explora canales para empezar.</p><Link to="/" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent">Explorar creadoras</Link></div></div>}
          {!loading && !error && items.map(entry => <ChannelFeedPost
            key={`${entry.kind}-${entry.item.id}`}
            entry={entry}
            handle={entry.item.creator}
            album={entry.album ?? null}
            canConsume={false}
            purchasing={false}
            purchasingAlbum={false}
            onPurchasePhoto={() => undefined}
            onPurchaseVideo={() => undefined}
            onPurchaseAlbum={() => undefined}
          />)}
          {!loading && !error && loadingMore && <div className="grid h-24 place-items-center border-t border-white/10 bg-black text-xs text-white/70">Cargando más publicaciones…</div>}
          {!loading && !error && moreError && <div className="grid gap-2 border-t border-white/10 bg-black p-4 text-center text-xs text-white/75"><span>{moreError}</span><button type="button" onClick={() => void loadPage(nextPage.current)} className="mx-auto min-h-10 rounded-lg border border-white/20 px-3 font-semibold text-white">Reintentar</button></div>}
          {!loading && !error && !hasMore && items.length > 0 && <div className="border-t border-white/10 bg-black px-4 py-5 text-center text-xs text-white/55">Estás al día con todo tu contenido.</div>}
        </div>
        <div className="mt-3 flex items-center justify-between px-1 text-[11px] text-muted"><span>Desliza para ver más</span><Link to="/" className="font-semibold text-accent lg:hidden">Descubrir canales</Link></div>
      </section>
    </div>
  </div>
}

function PlayIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-6"><path d="M5 7.5A2.5 2.5 0 0 1 7.5 5h9A2.5 2.5 0 0 1 19 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 16.5v-9Z" stroke="currentColor" strokeWidth="1.6"/><path d="m10 8.5 5 3.5-5 3.5v-7Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"/></svg>
}
