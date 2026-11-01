import { useEffect, useRef, useState, type UIEvent } from 'react'
import { CurrencyMark } from '../../components/ui/CurrencyMark'
import type { Photo } from '../../services/types'
import { formatCredits } from '../../utils/format'
import { ContentComments } from './ContentComments'
import { ContentReactions } from './ContentReactions'
import { ContentWatermark } from './ContentWatermark'

function photoUrl(handle: string, photo: Photo) {
  return `${window.location.origin}/c/${encodeURIComponent(handle)}#foto-${photo.id}`
}

export function PhotoGallery({
  photos,
  handle,
  onPurchase,
  purchasingPhoto,
}: {
  photos: Photo[]
  handle: string
  onPurchase?: (photo: Photo) => void
  purchasingPhoto?: number | null
}) {
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [shareMessage, setShareMessage] = useState('')
  const feedRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (viewerIndex === null) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setViewerIndex(null)
      if (event.key === 'ArrowDown') feedRef.current?.scrollBy({ top: feedRef.current.clientHeight, behavior: 'smooth' })
      if (event.key === 'ArrowUp') feedRef.current?.scrollBy({ top: -feedRef.current.clientHeight, behavior: 'smooth' })
    }
    window.addEventListener('keydown', closeOnEscape)
    requestAnimationFrame(() => {
      if (feedRef.current) feedRef.current.scrollTo({ top: viewerIndex * feedRef.current.clientHeight })
      setActiveIndex(viewerIndex)
    })
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [viewerIndex])

  async function share(photo: Photo) {
    const url = photoUrl(handle, photo)
    setShareMessage('')
    try {
      if (navigator.share) {
        await navigator.share({ title: photo.title, text: `Mira esta publicación de @${handle} en VaRapando`, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setShareMessage('Enlace copiado.')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setShareMessage(url)
    }
  }

  function updateActiveIndex(event: UIEvent<HTMLDivElement>) {
    const root = event.currentTarget
    setActiveIndex(Math.min(photos.length - 1, Math.max(0, Math.round(root.scrollTop / root.clientHeight))))
  }

  return <>
    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {photos.map((photo, index) => <article id={`foto-${photo.id}`} key={photo.id} className="min-w-0 overflow-hidden rounded-2xl border border-line bg-surface">
        <button type="button" onClick={() => { setShareMessage(''); setViewerIndex(index) }} aria-label={`Ver foto: ${photo.title}`} className="group relative block aspect-[4/5] w-full select-none overflow-hidden bg-black" onContextMenu={(event) => event.preventDefault()}>
          {photo.image ? <img src={photo.image} alt={photo.title} loading="lazy" draggable={false} className="size-full object-cover transition duration-300 group-hover:scale-[1.03]" /> : <span className="absolute inset-0 grid place-items-center bg-gradient-to-br from-accent/50 via-surface to-bg p-4 text-center text-sm font-semibold">{photo.visibility === 'pay_per_view' ? 'Compra única' : 'Solo miembros'}</span>}
          {!photo.locked && photo.visibility !== 'public' && <ContentWatermark />}
          <span className="absolute bottom-2 right-2 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-semibold text-white">Ver foto ↗</span>
        </button>
        {photo.locked && photo.visibility === 'pay_per_view' && onPurchase && <button type="button" disabled={purchasingPhoto === photo.id} onClick={() => onPurchase(photo)} className="mx-3 mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-accent px-3 py-2 text-xs font-semibold text-on-accent disabled:opacity-60"><CurrencyMark className="size-4" />{purchasingPhoto === photo.id ? 'Procesando…' : `Comprar foto · ${formatCredits(photo.price_credits)}`}</button>}
        <div className="flex items-start justify-between gap-3 px-3 py-3"><div className="min-w-0"><h3 className="truncate text-sm font-semibold">{photo.title}</h3><p className="mt-1 text-xs text-muted">{photo.view_count.toLocaleString('es')} vistas</p></div><button type="button" onClick={() => void share(photo)} aria-label={`Compartir ${photo.title}`} className="grid size-9 shrink-0 place-items-center rounded-full border border-line text-muted transition hover:border-accent/50 hover:text-accent"><ShareIcon /></button></div>
        {!photo.locked && <><ContentReactions kind="photo" id={photo.id} creator={photo.creator} initial={photo} /><ContentComments kind="photo" id={photo.id} /></>}
      </article>)}
    </div>
    {shareMessage && viewerIndex === null && <p role="status" className="mt-3 break-all text-xs text-muted">{shareMessage}</p>}

    {viewerIndex !== null && photos.length > 0 && <div role="dialog" aria-modal="true" aria-label="Visor de fotos del canal" className="fixed inset-0 z-[100] bg-black text-white">
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between bg-gradient-to-b from-black/75 to-transparent px-4 pb-8 pt-[max(1rem,env(safe-area-inset-top))] sm:px-6">
        <div className="pointer-events-auto"><p className="text-sm font-semibold">@{handle}</p><p className="mt-1 text-xs text-white/65">Desliza para ver más · {activeIndex + 1} / {photos.length}</p></div>
        <button type="button" autoFocus onClick={() => setViewerIndex(null)} aria-label="Cerrar visor" className="pointer-events-auto grid size-11 place-items-center rounded-full border border-white/20 bg-black/40 text-2xl backdrop-blur hover:bg-white/15">×</button>
      </header>
      <div ref={feedRef} onScroll={updateActiveIndex} className="h-[100dvh] snap-y snap-mandatory overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {photos.map((photo, index) => <article data-feed-index={index} key={photo.id} className="relative flex h-[100dvh] min-h-[100svh] snap-start snap-always items-center justify-center overflow-hidden bg-black px-3 pb-[calc(8rem+env(safe-area-inset-bottom))] pt-[calc(5rem+env(safe-area-inset-top))] sm:px-8 sm:pb-20 sm:pt-16">
          {photo.image ? <img src={photo.image} alt={photo.title} draggable={false} className="max-h-full max-w-full select-none object-contain" onContextMenu={(event) => event.preventDefault()} /> : <div className="grid size-full max-h-[70dvh] max-w-lg place-items-center rounded-3xl border border-white/15 bg-gradient-to-br from-white/10 to-black p-8 text-center"><div><span className="text-4xl">⌑</span><h2 className="mt-3 font-display text-2xl font-bold">Contenido exclusivo</h2><p className="mt-2 text-sm text-white/70">{photo.visibility === 'pay_per_view' ? 'Desbloquea esta foto para verla.' : 'Necesitas acceso al canal para ver esta foto.'}</p>{photo.locked && photo.visibility === 'pay_per_view' && onPurchase && <button type="button" disabled={purchasingPhoto === photo.id} onClick={() => onPurchase(photo)} className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-on-accent disabled:opacity-60"><CurrencyMark className="size-5" />{purchasingPhoto === photo.id ? 'Procesando…' : `Desbloquear · ${formatCredits(photo.price_credits)}`}</button>}</div></div>}
          {photo.image && !photo.locked && photo.visibility !== 'public' && <div className="pointer-events-none absolute inset-0"><ContentWatermark /></div>}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-52 bg-gradient-to-t from-black/90 via-black/35 to-transparent sm:h-44" />
          <div className="absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] left-4 right-20 z-20 max-w-2xl sm:bottom-8 sm:left-8">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/65">@{handle}</p><h2 className="mt-1 line-clamp-2 font-display text-xl font-bold sm:text-2xl">{photo.title}</h2>{photo.description && <p className="mt-2 line-clamp-3 text-sm leading-6 text-white/75">{photo.description}</p>}
          </div>
          <div className="absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-20 flex flex-col items-center gap-3 sm:bottom-8 sm:right-8">
            <button type="button" onClick={() => void share(photo)} aria-label="Compartir publicación" className="grid size-12 place-items-center rounded-full border border-white/20 bg-black/45 shadow-lg backdrop-blur transition hover:bg-white/15"><ShareIcon /></button>
            <span className="text-[10px] font-semibold text-white/75">Compartir</span>
            {shareMessage && <span role="status" className="max-w-52 break-all rounded-lg bg-black/75 px-3 py-2 text-right text-xs">{shareMessage}</span>}
          </div>
        </article>)}
      </div>
    </div>}
  </>
}

function ShareIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5"><path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
}
