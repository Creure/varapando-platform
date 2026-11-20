import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../services/api'
import type { ForYouEntry, Photo, Video } from '../../services/types'
import { ContentComments } from './ContentComments'
import { ContentWatermark } from './ContentWatermark'
import { CurrencyMark } from '../../components/ui/CurrencyMark'
import { formatCredits } from '../../utils/format'

type LikeResult = { liked: boolean; likes_count: number }

export function ForYouFeedPost({ entry }: { entry: ForYouEntry }) {
  const [post, setPost] = useState(entry)
  const { kind, item } = post
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const videoRef = useRef<HTMLVideoElement>(null)
  const feedbackTimer = useRef<number | null>(null)
  const [liked, setLiked] = useState(item.liked_by_me)
  const [likesCount, setLikesCount] = useState(item.likes_count)
  const [commentsCount, setCommentsCount] = useState(post.comments_count ?? 0)
  const [likeBusy, setLikeBusy] = useState(false)
  const [likeError, setLikeError] = useState('')
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [shareMessage, setShareMessage] = useState('')
  const [purchaseBusy, setPurchaseBusy] = useState(false)
  const [purchaseMessage, setPurchaseMessage] = useState('')
  const [videoPlaying, setVideoPlaying] = useState(false)
  const [videoMuted, setVideoMuted] = useState(true)
  const [videoCurrentTime, setVideoCurrentTime] = useState(0)
  const [videoDuration, setVideoDuration] = useState(0)
  const [videoFeedback, setVideoFeedback] = useState<'play' | 'pause' | null>(null)
  const isOwnContent = user?.handle === item.creator
  const kindPath = kind === 'photo' ? 'photos' : 'videos'
  const accessVisibility = post.album?.visibility ?? item.visibility
  const accessPrice = post.album?.price_credits ?? item.price_credits
  const videoFile = kind === 'video' ? item.file : null
  const anchor = kind === 'photo' ? `foto-${item.id}` : `video-${item.id}`
  const shareUrl = `${window.location.origin}/c/${encodeURIComponent(item.creator)}#${anchor}`

  useEffect(() => {
    setPost(entry)
  }, [entry])

  useEffect(() => {
    setLiked(item.liked_by_me)
    setLikesCount(item.likes_count)
    setCommentsCount(post.comments_count ?? 0)
  }, [item.id, item.liked_by_me, item.likes_count, post.comments_count])

  useEffect(() => {
    if (kind !== 'video' || item.locked || !item.file || !videoRef.current) return
    const video = videoRef.current
    const observer = new IntersectionObserver(([visibility]) => {
      if (visibility?.isIntersecting && visibility.intersectionRatio >= 0.7) {
        video.muted = true
        setVideoMuted(true)
        void video.play().catch(() => setVideoPlaying(false))
      } else {
        video.pause()
      }
    }, { threshold: [0, 0.7] })
    observer.observe(video)
    return () => {
      observer.disconnect()
      video.pause()
    }
  }, [kind, item.id, item.locked, videoFile])

  useEffect(() => () => {
    if (feedbackTimer.current !== null) window.clearTimeout(feedbackTimer.current)
  }, [])

  useEffect(() => {
    if (!commentsOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCommentsOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [commentsOpen])

  const updateCommentsCount = useCallback((count: number) => setCommentsCount(count), [])

  function showVideoFeedback(state: 'play' | 'pause') {
    setVideoFeedback(state)
    if (feedbackTimer.current !== null) window.clearTimeout(feedbackTimer.current)
    feedbackTimer.current = window.setTimeout(() => setVideoFeedback(null), 700)
  }

  function toggleVideoPlayback() {
    const video = videoRef.current
    if (!video) return
    if (video.paused) {
      void video.play().then(() => showVideoFeedback('play')).catch(() => showVideoFeedback('play'))
    } else {
      video.pause()
      showVideoFeedback('pause')
    }
  }

  function seekVideo(value: number) {
    const video = videoRef.current
    if (!video || !videoDuration) return
    video.currentTime = value
    setVideoCurrentTime(value)
  }

  function toggleVideoMute() {
    const video = videoRef.current
    if (!video) return
    video.muted = !video.muted
    setVideoMuted(video.muted)
  }

  async function unlockContent() {
    if (!user) return navigate('/login', { state: { from: { pathname: '/for-you' } } })
    if (user.role !== 'fan' || purchaseBusy) return
    setPurchaseBusy(true)
    setPurchaseMessage('')
    try {
      const purchasePath = post.album
        ? `/albums/${post.album.id}/purchase/`
        : `/${kindPath}/${item.id}/purchase/`
      await api.post(purchasePath)
      const detailPath = `/${kindPath}/${item.id}/`
      const unlockedItem = kind === 'photo'
        ? await api.get<Photo>(detailPath)
        : await api.get<Video>(detailPath)
      setPost(current => current.kind === kind ? { ...current, item: unlockedItem } as ForYouEntry : current)
      setPurchaseMessage('Acceso desbloqueado. El contenido ya está listo.')
    } catch (reason) {
      setPurchaseMessage(reason instanceof Error ? reason.message : 'No se pudo completar el desbloqueo.')
    } finally {
      setPurchaseBusy(false)
    }
  }

  async function toggleLike() {
    if (!user) return navigate('/login')
    if (isOwnContent || likeBusy) return
    setLikeBusy(true)
    setLikeError('')
    try {
      const endpoint = `/${kindPath}/${item.id}/like/`
      const result = liked ? await api.delete<LikeResult>(endpoint) : await api.post<LikeResult>(endpoint)
      setLiked(result.liked)
      setLikesCount(result.likes_count)
    } catch (reason) {
      setLikeError(reason instanceof Error ? reason.message : 'No se pudo actualizar el me gusta.')
    } finally {
      setLikeBusy(false)
    }
  }

  async function share() {
    setShareMessage('')
    try {
      if (navigator.share) {
        await navigator.share({ title: item.title, text: `Mira esta publicación de @${item.creator} en VaRapando`, url: shareUrl })
        return
      }
      await navigator.clipboard.writeText(shareUrl)
      setShareMessage('Enlace copiado')
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return
      setShareMessage(shareUrl)
    }
  }

  return <article id={anchor} className="relative flex h-full min-h-full snap-start snap-always flex-col justify-end overflow-hidden bg-black text-white">
    {!item.locked && kind === 'photo' && item.image && <img src={item.image} alt={item.title} loading="lazy" decoding="async" draggable={false} onContextMenu={event => event.preventDefault()} className="absolute inset-0 size-full select-none object-cover object-center" />}
    {item.locked && kind === 'video' && item.thumbnail && <img src={item.thumbnail} alt="" loading="lazy" className="absolute inset-0 size-full scale-105 object-cover object-center blur-sm" />}
    {!item.locked && kind === 'video' && item.file && <video
      ref={videoRef}
      src={item.file}
      poster={item.thumbnail ?? undefined}
      playsInline
      loop
      muted={videoMuted}
      preload="none"
      disablePictureInPicture
      disableRemotePlayback
      onClick={toggleVideoPlayback}
      onPlay={() => setVideoPlaying(true)}
      onPause={() => setVideoPlaying(false)}
      onLoadedMetadata={(event) => setVideoDuration(event.currentTarget.duration || 0)}
      onDurationChange={(event) => setVideoDuration(event.currentTarget.duration || 0)}
      onTimeUpdate={(event) => setVideoCurrentTime(event.currentTarget.currentTime)}
      onContextMenu={event => event.preventDefault()}
      className="absolute inset-0 size-full cursor-pointer object-cover object-center"
    />}
    {!item.locked && (post.album ? post.album.visibility !== 'public' : item.visibility !== 'public') && <div className="pointer-events-none absolute inset-0"><ContentWatermark /></div>}
    {!item.locked && <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-64 bg-gradient-to-t from-black/95 via-black/45 to-transparent sm:h-72" />}
    <span className="pointer-events-none absolute left-4 top-[max(1rem,env(safe-area-inset-top))] z-20 rounded-full border border-white/15 bg-black/45 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/90 backdrop-blur">{kind === 'photo' ? 'Foto' : 'Video'}{post.album ? ` · ${post.album.title}` : ''}</span>

    {kind === 'video' && item.file && !item.locked && <>
      <button type="button" onClick={toggleVideoMute} aria-label={videoMuted ? 'Activar sonido' : 'Silenciar video'} className="absolute right-4 top-[max(1rem,env(safe-area-inset-top))] z-30 grid size-10 place-items-center rounded-full border border-white/15 bg-black/45 text-white shadow-lg backdrop-blur transition active:scale-95"><VolumeIcon muted={videoMuted} /></button>
      {!videoPlaying && !videoFeedback && <button type="button" onClick={toggleVideoPlayback} aria-label="Reproducir video" className="absolute left-1/2 top-1/2 z-20 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/35 bg-black/35 text-white shadow-xl backdrop-blur-md transition active:scale-90 sm:size-[4.5rem]"><PlayIcon /></button>}
      {videoFeedback && <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-20 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white shadow-xl backdrop-blur-sm"><PlaybackIcon state={videoFeedback} /></div>}
      {!!videoDuration && <div className="pointer-events-auto absolute inset-x-3 bottom-1 z-30 flex h-7 items-center sm:inset-x-5">
        <div className="pointer-events-none relative h-[3px] w-full overflow-visible rounded-full bg-white/40 shadow-sm">
          <span className="absolute inset-y-0 left-0 rounded-full bg-white" style={{ width: `${Math.min(100, (videoCurrentTime / videoDuration) * 100)}%` }} />
          <span className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow" style={{ left: `${Math.min(100, (videoCurrentTime / videoDuration) * 100)}%` }} />
        </div>
        <input type="range" min="0" max={videoDuration} step="0.1" value={Math.min(videoCurrentTime, videoDuration)} onChange={event => seekVideo(Number(event.currentTarget.value))} aria-label="Avance del video" className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0 touch-pan-x" />
      </div>}
    </>}

    {item.locked ? <div className="absolute inset-0 z-20 flex items-center justify-center bg-gradient-to-b from-black/55 via-black/45 to-black/85 p-6 text-center">
      <div className="max-w-sm">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl border border-white/15 bg-white/10 text-white shadow-lg backdrop-blur"><LockIcon /></span>
        <p className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-white/65">Contenido exclusivo</p>
        <h2 className="mt-1 font-display text-2xl font-bold leading-tight sm:text-3xl">{item.title}</h2>
        <p className="mx-auto mt-2 max-w-xs text-sm leading-5 text-white/75">Publicado por @{item.creator}{post.album ? ` · ${post.album.title}` : ''}</p>
        {accessVisibility === 'subscribers' ? user ? <Link to={`/c/${encodeURIComponent(item.creator)}#membership`} className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-on-accent shadow-lg shadow-accent/25 transition hover:brightness-110"><MembershipIcon />Ver membres&iacute;as</Link>
          : <Link to="/login" state={{ from: { pathname: `/c/${encodeURIComponent(item.creator)}`, hash: '#membership' } }} className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-on-accent shadow-lg shadow-accent/25 transition hover:brightness-110"><MembershipIcon />Inicia sesi&oacute;n para acceder</Link>
          : accessVisibility === 'pay_per_view' && !user ? <Link to="/login" state={{ from: { pathname: location.pathname, search: location.search } }} className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-on-accent shadow-lg shadow-accent/25 transition hover:brightness-110"><CurrencyMark className="size-5" />Inicia sesi&oacute;n para desbloquear &middot; {formatCredits(accessPrice)}</Link>
          : accessVisibility === 'pay_per_view' && user?.role === 'fan' ? <button type="button" disabled={purchaseBusy} onClick={() => void unlockContent()} className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-on-accent shadow-lg shadow-accent/25 transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"><CurrencyMark className="size-5" />{purchaseBusy ? 'Desbloqueando...' : `Desbloquear - ${formatCredits(accessPrice)}`}</button>
          : <Link to={`/c/${encodeURIComponent(item.creator)}`} className="mt-5 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white/10 px-5 py-3 text-sm font-bold text-white ring-1 ring-white/20 backdrop-blur transition hover:bg-white/15">Visitar canal</Link>}
        {purchaseMessage && <p role="status" className="mx-auto mt-3 max-w-xs rounded-xl bg-black/45 px-3 py-2 text-xs text-white/90">{purchaseMessage}{/saldo insuficiente/i.test(purchaseMessage) && <><br /><Link to="/wallet" className="mt-1 inline-block font-bold underline underline-offset-2">Recargar monedero</Link></>}</p>}
      </div>
    </div> : <>
      <div className="pointer-events-none relative z-20 flex items-end justify-between gap-3 px-4 pb-5 pr-20 sm:px-6 sm:pb-7 sm:pr-24">
        <div className="min-w-0">
          <Link to={`/c/${encodeURIComponent(item.creator)}`} className="pointer-events-auto inline-flex min-h-8 items-center rounded-full bg-black/30 pr-3 text-xs font-semibold text-white/90 backdrop-blur">
            <span className="mr-2 grid size-7 place-items-center rounded-full border border-white/20 bg-white/10 text-[10px] font-bold uppercase">{item.creator.slice(0, 1)}</span>@{item.creator}
          </Link>
          <h2 className="mt-2 line-clamp-2 font-display text-xl font-bold leading-tight sm:text-2xl">{item.title}</h2>
          {item.description && <p className="mt-1.5 line-clamp-3 max-w-2xl text-sm leading-5 text-white/75">{item.description}</p>}
          {likeError && <p role="status" className="pointer-events-auto mt-2 text-xs text-rose-200">{likeError}</p>}
          {shareMessage && <p role="status" className="pointer-events-auto mt-2 max-w-full break-all rounded-lg bg-black/70 px-3 py-2 text-xs text-white/90">{shareMessage}</p>}
        </div>
      </div>

      <div className="pointer-events-auto absolute bottom-24 right-3 z-30 flex flex-col items-center gap-4 sm:bottom-28 sm:right-5 sm:gap-5">
        <div className="flex flex-col items-center gap-1.5">
          <button type="button" disabled={likeBusy || isOwnContent} onClick={() => void toggleLike()} aria-label={liked ? 'Quitar me gusta' : 'Me gusta'} aria-pressed={liked} className={`grid size-12 place-items-center rounded-full border border-white/15 bg-black/40 shadow-lg backdrop-blur transition active:scale-90 disabled:cursor-not-allowed disabled:opacity-60 sm:size-14 ${liked ? 'text-accent' : 'text-white'}`}><HeartIcon active={liked} /></button>
          <span className="text-[11px] font-semibold text-white drop-shadow">{likesCount.toLocaleString('es')}</span>
        </div>
        <div className="flex flex-col items-center gap-1.5">
          <button type="button" onClick={() => setCommentsOpen(true)} aria-label={`Ver ${commentsCount} comentarios`} className="grid size-12 place-items-center rounded-full border border-white/15 bg-black/40 text-white shadow-lg backdrop-blur transition active:scale-90 sm:size-14"><CommentIcon /></button>
          <span className="max-w-14 text-center text-[10px] font-semibold leading-tight text-white drop-shadow">Ver comentarios</span>
          <span className="text-[11px] font-semibold text-white drop-shadow">{commentsCount.toLocaleString('es')}</span>
        </div>
        <div className="flex flex-col items-center gap-1.5">
          <button type="button" onClick={() => void share()} aria-label="Compartir publicación" className="grid size-12 place-items-center rounded-full border border-white/15 bg-black/40 text-white shadow-lg backdrop-blur transition active:scale-90 sm:size-14"><ShareIcon /></button>
          <span className="text-[10px] font-semibold text-white drop-shadow">Compartir</span>
        </div>
      </div>
    </>}

    {commentsOpen && <div className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center sm:p-5">
      <button type="button" onClick={() => setCommentsOpen(false)} aria-label="Cerrar comentarios" className="absolute inset-0 bg-black/70 backdrop-blur-[2px]" />
      <section role="dialog" aria-modal="true" aria-labelledby={`comments-title-${kind}-${item.id}`} className="relative z-10 flex h-[min(88dvh,52rem)] max-h-[calc(100dvh-env(safe-area-inset-top)-0.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-t-[1.6rem] border border-line bg-surface shadow-2xl sm:h-[min(82vh,52rem)] sm:rounded-2xl">
        <div aria-hidden="true" className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-muted/40 sm:hidden" />
        <header className="flex shrink-0 items-center justify-between border-b border-line px-5 py-4">
          <div><h3 id={`comments-title-${kind}-${item.id}`} className="font-display text-lg font-bold">Comentarios</h3><p className="mt-0.5 text-xs text-muted">{commentsCount.toLocaleString('es')} comentarios · @{item.creator}</p></div>
          <button type="button" autoFocus onClick={() => setCommentsOpen(false)} aria-label="Cerrar panel de comentarios" className="grid size-10 place-items-center rounded-full border border-line bg-bg text-xl text-muted transition hover:text-ink">×</button>
        </header>
        <div className="min-h-0 flex-1 overflow-hidden px-4 pt-2 sm:px-5">
          <ContentComments kind={kind} id={item.id} onCountChange={updateCommentsCount} />
        </div>
      </section>
    </div>}
  </article>
}

function HeartIcon({ active }: { active: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill={active ? 'currentColor' : 'none'} className="size-6"><path d="M20.4 8.8c0 4.2-8.4 10.2-8.4 10.2S3.6 13 3.6 8.8A4.3 4.3 0 0 1 12 6.2a4.3 4.3 0 0 1 8.4 2.6Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/></svg>
}

function CommentIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-6"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.3-3A7.5 7.5 0 1 1 20 11.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/><path d="M8.5 11.5h.01m3.49 0h.01m3.49 0h.01" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/></svg>
}

function ShareIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5"><path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
}

function PlayIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="ml-1 size-7"><path d="M6.5 4.8a1 1 0 0 1 1.5-.86l12 7.2a1 1 0 0 1 0 1.72l-12 7.2a1 1 0 0 1-1.5-.86V4.8Z" /></svg>
}

function PlaybackIcon({ state }: { state: 'play' | 'pause' }) {
  return state === 'play'
    ? <PlayIcon />
    : <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="size-7"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" /></svg>
}

function VolumeIcon({ muted }: { muted: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5"><path d="M4 10v4h3l4 3V7l-4 3H4Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />{muted ? <path d="m15 9 5 6m0-6-5 6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /> : <><path d="M14 9.5a4 4 0 0 1 0 5m2.5-7.5a7 7 0 0 1 0 10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></>}</svg>
}

function LockIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-7"><rect x="4.5" y="10" width="15" height="11" rx="2.5" stroke="currentColor" strokeWidth="1.7"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
}

function MembershipIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5"><path d="M16 20v-1.5a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4V20m6-9a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8-4v6m3-3h-6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
}
