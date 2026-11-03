import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CurrencyMark } from '../../components/ui/CurrencyMark'
import type { Album, ForYouEntry, Photo, Video } from '../../services/types'
import { formatCredits } from '../../utils/format'
import { ContentComments } from './ContentComments'
import { ContentReactions } from './ContentReactions'
import { ContentWatermark } from './ContentWatermark'

type FeedAlbum = Pick<Album, 'id' | 'title' | 'visibility' | 'price_credits'>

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
  const items: ForYouEntry[] = [
    ...photos.map(item => ({ kind: 'photo' as const, item })),
    ...videos.filter(item => item.is_published).map(item => ({ kind: 'video' as const, item })),
  ].sort((a, b) => Date.parse(b.item.created_at) - Date.parse(a.item.created_at))
  const exclusiveSingles: ForYouEntry[] = [
    ...photos.filter(item => item.locked && item.album === null).map(item => ({ kind: 'photo' as const, item })),
    ...videos.filter(item => item.is_published && item.locked && item.album === null).map(item => ({ kind: 'video' as const, item })),
  ].sort((a, b) => Date.parse(b.item.created_at) - Date.parse(a.item.created_at))
  const exclusiveAlbums = albums.filter(album => album.locked)

  return <section id="canal-feed" className="mt-6 md:hidden" aria-label="Publicaciones del canal">
    <header className="mb-3 flex items-end justify-between gap-3">
      <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Publicaciones del canal</p><h2 className="mt-1 font-display text-xl font-bold">Para ti</h2></div>
      {items.length > 0 && <span className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-muted">{items.length} publicaciones</span>}
    </header>
    {purchaseError && <p role="alert" className="mb-3 rounded-xl border border-accent/30 bg-accent/5 p-3 text-sm text-accent">{purchaseError}</p>}
    {loading && <div className="grid h-[min(65svh,36rem)] place-items-center rounded-2xl border border-line bg-surface text-sm text-muted">Cargando publicaciones…</div>}
    {!loading && error && <p className="rounded-xl border border-line bg-surface p-4 text-sm text-muted">No se pudo cargar el contenido de este canal.</p>}
    {!loading && !error && items.length === 0 && <div className="grid min-h-64 place-items-center rounded-2xl border border-dashed border-line bg-surface/60 p-6 text-center"><div><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent/10 text-accent"><FeedIcon /></span><p className="mt-4 font-semibold">Aún no hay publicaciones</p><p className="mt-1 max-w-sm text-sm leading-6 text-muted">Cuando la creadora publique, verás sus fotos y videos aquí.</p>{canConsume && <a href="#membership" className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent">Ver membresías</a>}</div></div>}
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
        onPurchaseAlbum={(feedAlbum) => {
          const fullAlbum = albums.find(album => album.id === feedAlbum.id)
          if (fullAlbum) onPurchaseAlbum(fullAlbum)
        }}
      />)}
    </div>}
    {canConsume && <section id="canal-exclusivo" className="mt-7 scroll-mt-24">
      <div className="mb-3 flex items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Desbloquea más</p><h3 className="mt-1 font-display text-xl font-bold">Contenido exclusivo</h3></div><span className="text-xs text-muted">{exclusiveSingles.length + exclusiveAlbums.length} opciones</span></div>
      {exclusiveSingles.length === 0 && exclusiveAlbums.length === 0 ? <div className="rounded-2xl border border-dashed border-line bg-surface/50 p-5 text-sm text-muted">No hay publicaciones exclusivas disponibles en este canal por ahora.</div> : <div className="grid gap-3 sm:grid-cols-2">
        {exclusiveSingles.map(entry => <ExclusivePostCard key={`${entry.kind}-${entry.item.id}`} entry={entry} purchasing={entry.kind === 'photo' ? purchasingPhoto === entry.item.id : purchasingVideo === entry.item.id} onPurchasePhoto={onPurchasePhoto} onPurchaseVideo={onPurchaseVideo} />)}
        {exclusiveAlbums.map(album => <article key={`album-${album.id}`} className="overflow-hidden rounded-2xl border border-line bg-surface">
          <div className="relative grid aspect-[16/9] place-items-center overflow-hidden bg-[radial-gradient(ellipse_at_70%_15%,color-mix(in_oklab,var(--accent)_26%,transparent),transparent_55%),linear-gradient(135deg,var(--surface),var(--bg))]"><span className="absolute left-3 top-3 rounded-full border border-white/15 bg-black/45 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">Álbum</span><LockIcon /></div>
          <div className="p-4"><h4 className="font-semibold">{album.title}</h4>{album.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{album.description}</p>}<p className="mt-2 text-xs text-muted">{album.photo_count} fotos · {album.video_count} videos</p>
            {album.visibility === 'pay_per_view' ? <button type="button" disabled={purchasingAlbum === album.id} onClick={() => onPurchaseAlbum(album)} className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent disabled:opacity-60"><CurrencyMark className="size-5" />{purchasingAlbum === album.id ? 'Procesando…' : `Desbloquear · ${formatCredits(album.price_credits)}`}</button> : <a href="#membership" className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-line px-4 py-2.5 text-sm font-semibold transition hover:border-accent/50 hover:text-accent">Ver membresías</a>}
          </div>
        </article>)}
      </div>}
    </section>}
  </section>
}

function ExclusivePostCard({ entry, purchasing, onPurchasePhoto, onPurchaseVideo }: {
  entry: ForYouEntry
  purchasing: boolean
  onPurchasePhoto: (photo: Photo) => void
  onPurchaseVideo: (video: Video) => void
}) {
  const { kind, item } = entry
  const isPayPerView = item.visibility === 'pay_per_view'
  return <article className="overflow-hidden rounded-2xl border border-line bg-surface">
    <div className="relative grid aspect-[16/9] place-items-center overflow-hidden bg-[radial-gradient(ellipse_at_70%_15%,color-mix(in_oklab,var(--accent)_26%,transparent),transparent_55%),linear-gradient(135deg,var(--surface),var(--bg))]">
      {kind === 'video' && item.thumbnail && <img src={item.thumbnail} alt="" aria-hidden="true" loading="lazy" className="absolute inset-0 size-full object-cover opacity-40 blur-sm" />}
      <span className="absolute left-3 top-3 rounded-full border border-white/15 bg-black/45 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">{isPayPerView ? 'Compra única' : 'Solo miembros'}</span>
      <LockIcon />
    </div>
    <div className="p-4"><p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-accent">{kind === 'photo' ? 'Foto exclusiva' : 'Video exclusivo'}</p><h4 className="mt-1 font-semibold">{item.title}</h4>{item.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{item.description}</p>}
      {isPayPerView ? <button type="button" disabled={purchasing} onClick={() => kind === 'photo' ? onPurchasePhoto(item) : onPurchaseVideo(item)} className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-on-accent disabled:opacity-60"><CurrencyMark className="size-5" />{purchasing ? 'Procesando…' : `Desbloquear · ${formatCredits(item.price_credits)}`}</button> : <a href="#membership" className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-line px-4 py-2.5 text-sm font-semibold transition hover:border-accent/50 hover:text-accent">Ver membresías</a>}
    </div>
  </article>
}

export function ChannelFeedPost({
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
  entry: ForYouEntry
  handle: string
  album: FeedAlbum | null
  canConsume: boolean
  purchasing: boolean
  purchasingAlbum: boolean
  onPurchasePhoto: (photo: Photo) => void
  onPurchaseVideo: (video: Video) => void
  onPurchaseAlbum: (album: FeedAlbum) => void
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

function FeedIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-13Z" stroke="currentColor" strokeWidth="1.7"/><path d="m10 8.5 5 3.5-5 3.5v-7Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"/></svg>
}

function LockIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="relative size-7 text-white/80"><rect x="5" y="10" width="14" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.7"/><path d="M8 10V7a4 4 0 1 1 8 0v3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>
}
