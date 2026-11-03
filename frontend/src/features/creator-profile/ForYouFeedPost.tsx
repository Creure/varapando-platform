import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../services/api'
import type { ForYouEntry } from '../../services/types'
import { ContentComments } from './ContentComments'
import { ContentWatermark } from './ContentWatermark'

type LikeResult = { liked: boolean; likes_count: number }

export function ForYouFeedPost({ entry }: { entry: ForYouEntry }) {
  const { kind, item } = entry
  const { user } = useAuth()
  const navigate = useNavigate()
  const [liked, setLiked] = useState(item.liked_by_me)
  const [likesCount, setLikesCount] = useState(item.likes_count)
  const [commentsCount, setCommentsCount] = useState(entry.comments_count ?? 0)
  const [likeBusy, setLikeBusy] = useState(false)
  const [likeError, setLikeError] = useState('')
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [shareMessage, setShareMessage] = useState('')
  const isOwnContent = user?.handle === item.creator
  const kindPath = kind === 'photo' ? 'photos' : 'videos'
  const anchor = kind === 'photo' ? `foto-${item.id}` : `video-${item.id}`
  const shareUrl = `${window.location.origin}/c/${encodeURIComponent(item.creator)}#${anchor}`

  useEffect(() => {
    setLiked(item.liked_by_me)
    setLikesCount(item.likes_count)
    setCommentsCount(entry.comments_count ?? 0)
  }, [entry.comments_count, item.id, item.liked_by_me, item.likes_count])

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
    {!item.locked && kind === 'video' && item.file && <video src={item.file} poster={item.thumbnail ?? undefined} controls playsInline preload="none" controlsList="nodownload noplaybackrate noremoteplayback" disablePictureInPicture disableRemotePlayback onContextMenu={event => event.preventDefault()} className="absolute inset-0 size-full object-cover object-center" />}
    {!item.locked && (entry.album ? entry.album.visibility !== 'public' : item.visibility !== 'public') && <div className="pointer-events-none absolute inset-0"><ContentWatermark /></div>}
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-64 bg-gradient-to-t from-black/95 via-black/45 to-transparent sm:h-72" />
    <span className="pointer-events-none absolute left-4 top-[max(1rem,env(safe-area-inset-top))] z-20 rounded-full border border-white/15 bg-black/45 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white/90 backdrop-blur">{kind === 'photo' ? 'Foto' : 'Video'}{entry.album ? ` · ${entry.album.title}` : ''}</span>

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
