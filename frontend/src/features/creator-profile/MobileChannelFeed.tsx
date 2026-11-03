import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CurrencyMark } from '../../components/ui/CurrencyMark'
import type { Album, Photo, Video } from '../../services/types'
import { formatCredits } from '../../utils/format'
import { ContentComments } from './ContentComments'
import { ContentReactions } from './ContentReactions'
import { ContentWatermark } from './ContentWatermark'

type FeedItem = { kind: 'photo'; item: Photo } | { kind: 'video'; item: Video }

export function MobileChannelFeed({
  handle,
  photos,
  videos,
  albums,
  canConsume,
  loading,
  error,
  purchasingPhoto,
  purchasingVideo,
  purchasingAlbum,
  purchaseError,
  onPurchasePhoto,
  onPurchaseVideo,
  onPurchaseAlbum,
}: {
  handle: string
  photos: Photo[]
  videos: Video[]
  albums: Album[]
  canConsume: boolean
  loading: boolean
  error?: string
  purchasingPhoto: number | null
  purchasingVideo: number | null
  purchasingAlbum: number | null
  purchaseError: string
  onPurchasePhoto: (photo: Photo) => void
  onPurchaseVideo: (video: Video) => void
  onPurchaseAlbum: (album: Album) => void
}) {
  const items: FeedItem[] = [
    ...photos.map(item => ({ kind: 'photo' as const, item })),
    ...videos.filter(item => item.is_published).map(item => ({ kind: 'video' as const, item })),
  ].sort((a, b) => Date.parse(b.item.created_at) - Date.parse(a.item.created_at))

  return <section id="canal-feed" className="mt-6 md:hidden" aria-label="Publicaciones del canal">
    <header className="mb-3 flex items-end justify-between gap-3">
      <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Explora el canal</p><h2 className="mt-1 font-display text-xl font-bold">Para ti</h2></div>
      {items.length > 0 && <span className="text-xs text-muted">Desliza hacia arriba</span>}
    </header>
    {purchaseError && <p role="alert" className="mb-3 rounded-xl border border-accent/30 bg-accent/5 p-3 text-sm text-accent">{purchaseError}</p>}
    {loading && <div className="grid h-[min(65svh,36rem)] place-items-center rounded-2xl border border-line bg-surface text-sm text-muted">Cargando publicaciones…</div>}
    {!loading && error && <p className="rounded-xl border border-line bg-surface p-4 text-sm text-muted">No se pudo cargar el contenido de este canal.</p>}
    {!loading && !error && items.length === 0 && <div className="grid h-64 place-items-center rounded-2xl border border-line bg-surface p-6 text-center"><div><p className="font-semibold">Aún no hay publicaciones</p><p className="mt-1 text-sm text-muted">Cuando la creadora publique, encontrarás su contenido aquí.</p></div></div>}
    {!loading && !error && items.length > 0 && <div className="h-[calc(100svh-11rem)] min-h-[26rem] snap-y snap-mandatory overflow-y-auto overscroll-contain rounded-2xl border border-line bg-black [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map(entry => <ChannelFeedPost
        key={`${entry.kind}-${entry.item.id}`}
        entry={entry}
        handle={handle}
        album={entry.item.album ? albums.find(album => album.id === entry.item.album) ?? null : null}
        canConsume={canConsume}
        purchasing={entry.kind === 'photo' ? purchasingPhoto === entry.item.id : purchasingVideo === entry.item.id}
        purchasingAlbum={entry.item.album !== null && purchasingAlbum === entry.item.album}
        onPurchasePhoto={onPurchasePhoto}
        onPurchaseVideo={onPurchaseVideo}
        onPurchaseAlbum={onPurchaseAlbum}
      />)}
    </div>}
  </section>
}

function ChannelFeedPost({
  entry,
  handle,
  album,
  canConsume,
  purchasing,
  purchasingAlbum,
  onPurchasePhoto,
  onPurchaseVideo,
  onPurchaseAlbum,
}: {
  entry: FeedItem
  handle: string
  album: Album | null
  canConsume: boolean
  purchasing: boolean
  purchasingAlbum: boolean
  onPurchasePhoto: (photo: Photo) => void
  onPurchaseVideo: (video: Video) => void
  onPurchaseAlbum: (album: Album) => void
}) {
  const { kind, item } = entry
  const [shareMessage, setShareMessage] = useState('')
  const [detailsOpen, setDetailsOpen] = useState(false)
  const locked = item.locked
  const anchorId = kind === 'photo' ? `foto-${item.id}` : `video-${item.id}`
  const shareUrl = `${window.location.origin}/c/${encodeURIComponent(handle)}#${anchorId}`
  const label = kind === 'photo' ? 'Foto' : 'Video'

  async function share() {
    setShareMessage('')
    try {
      if (navigator.share) {
        await navigator.share({ title: item.title, text: `Mira esta publicación de @${handle} en VaRapando`, url: shareUrl })
        return
      }
      await navigator.clipboard.writeText(shareUrl)
      setShareMessage('Enlace copiado')
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return
      setShareMessage(shareUrl)
    }
  }

  function purchase() {
    if (album) onPurchaseAlbum(album)
    else if (item.album !== null) return
    else if (kind === 'photo') onPurchasePhoto(item)
    else onPurchaseVideo(item)
  }

  return <article id={anchorId} className="relative flex h-full min-h-full snap-start snap-always flex-col justify-end overflow-hidden bg-black text-white">
    {!locked && kind === 'photo' && item.image && <img src={item.image} alt={item.title} loading="lazy" decoding="async" draggable={false} onContextMenu={event => event.preventDefault()} className="absolute inset-0 size-full select-none object-contain" />}
    {!locked && kind === 'video' && item.file && <video src={item.file} poster={item.thumbnail ?? undefined} controls playsInline preload="none" controlsList="nodownload noplaybackrate noremoteplayback" disablePictureInPicture disableRemotePlayback onContextMenu={event => event.preventDefault()} className="absolute inset-x-0 top-0 h-[72%] w-full object-contain" />}
    {!locked && (album ? album.visibility !== 'public' : item.visibility !== 'public') && <div className="pointer-events-none absolute inset-0"><ContentWatermark /></div>}
    {locked && <div className="absolute inset-0 bg-gradient-to-br from-accent/25 via-[#15121a] to-black" />}
    {locked && kind === 'video' && item.thumbnail && <img src={item.thumbnail} alt="" aria-hidden="true" className="absolute inset-0 size-full object-cover opacity-25 blur-sm" />}
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-56 bg-gradient-to-t from-black/95 via-black/45 to-transparent" />
    <div className="pointer-events-none absolute left-4 top-4 z-20 rounded-full border border-white/15 bg-black/50 px-3 py-1.5 text-[11px] font-semibold backdrop-blur">{label}{album ? ` · ${album.title}` : ''}</div>

    <div className="pointer-events-none relative z-20 flex items-end justify-between gap-4 p-4 pb-5 sm:p-6">
      <div className="min-w-0 max-w-[78%]">
        <p className="text-xs font-semibold text-white/70">@{handle}</p>
        <h3 className="mt-1 line-clamp-2 font-display text-xl font-bold">{item.title}</h3>
        {item.description && <p className="mt-2 line-clamp-3 text-sm leading-5 text-white/75">{item.description}</p>}
        {locked && <div className="mt-3">
          <p className="text-sm text-white/75">{album?.visibility === 'pay_per_view' || item.visibility === 'pay_per_view' ? 'Desbloquea para ver esta publicación.' : 'Contenido exclusivo para miembros.'}</p>
          {canConsume && album?.visibility === 'pay_per_view' && <button type="button" disabled={purchasingAlbum} onClick={() => onPurchaseAlbum(album)} className="pointer-events-auto mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-on-accent disabled:opacity-60"><CurrencyMark className="size-5" />{purchasingAlbum ? 'Procesando…' : `Desbloquear álbum · ${formatCredits(album.price_credits)}`}</button>}
          {canConsume && item.album === null && item.visibility === 'pay_per_view' && <button type="button" disabled={purchasing} onClick={purchase} className="pointer-events-auto mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-on-accent disabled:opacity-60"><CurrencyMark className="size-5" />{purchasing ? 'Procesando…' : `Desbloquear · ${formatCredits(item.price_credits)}`}</button>}
          {canConsume && item.album === null && item.visibility !== 'pay_per_view' && <Link to="#membership" className="pointer-events-auto mt-3 inline-flex min-h-11 items-center rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-on-accent">Ver membresías</Link>}
          {canConsume && album && album.visibility !== 'pay_per_view' && <Link to="#membership" className="pointer-events-auto mt-3 inline-flex min-h-11 items-center rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-on-accent">Ver membresías</Link>}
        </div>}
      </div>
      <div className="relative z-30 flex shrink-0 flex-col items-center gap-4 pb-1">
        <button type="button" onClick={() => void share()} aria-label="Compartir publicación" className="grid size-12 place-items-center rounded-full border border-white/20 bg-black/50 backdrop-blur"><ShareIcon /></button>
        <span className="text-[10px] text-white/80">Compartir</span>
        {shareMessage && <span role="status" className="max-w-36 break-all rounded-lg bg-black/80 p-2 text-right text-[10px]">{shareMessage}</span>}
      </div>
    </div>
    {!locked && <details onToggle={event => setDetailsOpen(event.currentTarget.open)} className="relative z-30 border-t border-white/15 bg-black/60 px-4 py-2 backdrop-blur">
      <summary className="min-h-9 cursor-pointer list-none text-xs font-semibold text-white/80">Me gusta, calificaciones y comentarios</summary>
      {detailsOpen && <div className="max-h-52 overflow-y-auto rounded-lg bg-surface pb-2 text-ink">
        <ContentReactions kind={kind} id={item.id} creator={item.creator} initial={item} />
        <ContentComments kind={kind} id={item.id} />
      </div>}
    </details>}
  </article>
}

function ShareIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5"><path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
}
