import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { CreatorPromotion, Paginated } from '../../services/types'

const POPUP_SHOWN_KEY = 'varapando-promotion-popup-shown-session-v2'
const SESSION_WINDOW_MS = 30 * 24 * 60 * 60 * 1000

function delayForSessionFrequency(startsInLast30Days: number) {
  if (startsInLast30Days <= 2) return 5_000
  if (startsInLast30Days <= 6) return 10_000
  if (startsInLast30Days <= 15) return 20_000
  return 30_000
}

export function PromotedChannelPopup() {
  const { user, loading: authLoading } = useAuth()
  const { data } = useAsync(() => api.get<Paginated<CreatorPromotion>>('/creator-promotions/'), [])
  const [promotionIndex, setPromotionIndex] = useState(0)
  const [open, setOpen] = useState(false)
  const [shownThisSession, setShownThisSession] = useState(false)
  const [sessionRefresh, setSessionRefresh] = useState(0)
  const promotions = (data?.results ?? []).filter((item) => !(user?.role === 'creator' && item.handle === user.handle))

  useEffect(() => {
    const onSessionStart = (event: Event) => {
      const userId = (event as CustomEvent<{ userId: number }>).detail?.userId
      try {
        sessionStorage.removeItem(POPUP_SHOWN_KEY)
        if (userId) sessionStorage.removeItem(`varapando-promotion-popup-schedule-v2-${userId}`)
      } catch { /* Storage may be disabled. */ }
      setShownThisSession(false)
      setOpen(false)
      setSessionRefresh((current) => current + 1)
    }
    window.addEventListener('varapando:session-start', onSessionStart)
    return () => window.removeEventListener('varapando:session-start', onSessionStart)
  }, [])

  useEffect(() => {
    if (authLoading || !user || open || shownThisSession || promotions.length === 0) return
    try { if (sessionStorage.getItem(POPUP_SHOWN_KEY) === '1') return } catch { /* Keep working if storage is disabled. */ }

    const userKey = String(user.id)
    const historyKey = `varapando-promotion-login-history-${userKey}`
    const scheduleKey = `varapando-promotion-popup-schedule-v2-${userKey}`
    const now = Date.now()
    let schedule: { startedAt: number; delayMs: number } | null = null
    try {
      const savedSchedule = sessionStorage.getItem(scheduleKey)
      if (savedSchedule) schedule = JSON.parse(savedSchedule) as { startedAt: number; delayMs: number }
    } catch { /* Start a fresh schedule if stored data cannot be read. */ }

    if (!schedule || !Number.isFinite(schedule.startedAt) || !Number.isFinite(schedule.delayMs)) {
      let history: number[] = []
      try {
        const parsed: unknown = JSON.parse(localStorage.getItem(historyKey) || '[]')
        if (Array.isArray(parsed)) history = parsed as number[]
      } catch { /* Treat an unavailable history as a new visitor. */ }
      const recentHistory = history.filter((timestamp) => Number.isFinite(timestamp) && timestamp <= now && now - timestamp < SESSION_WINDOW_MS)
      schedule = { startedAt: now, delayMs: delayForSessionFrequency(recentHistory.length) }
      try { sessionStorage.setItem(scheduleKey, JSON.stringify(schedule)) } catch { /* The in-memory timeout still works. */ }
    }

    const wait = Math.max(0, schedule.startedAt + schedule.delayMs - now)
    const timer = window.setTimeout(() => {
      try {
        sessionStorage.setItem(POPUP_SHOWN_KEY, '1')
        sessionStorage.removeItem(scheduleKey)
      } catch { /* Keep the popup usable without storage. */ }
      setShownThisSession(true)
      setOpen(true)
    }, wait)
    return () => window.clearTimeout(timer)
  }, [authLoading, open, promotions.length, sessionRefresh, shownThisSession, user?.id])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open])

  if (!open || promotions.length === 0) return null
  const promotion = promotions[promotionIndex % promotions.length]
  if (!promotion) return null
  const move = (step: number) => setPromotionIndex((current) => (current + step + promotions.length) % promotions.length)

  return <div role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false) }} className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-black/80 p-3 backdrop-blur-md sm:p-6">
    <section role="dialog" aria-modal="true" aria-labelledby="promotion-popup-title" className="relative my-auto w-full max-w-5xl overflow-hidden rounded-3xl border border-white/15 bg-[#160e1d] text-white shadow-2xl shadow-black/60">
      <button type="button" autoFocus onClick={() => setOpen(false)} aria-label="Cerrar anuncio" className="absolute right-3 top-3 z-20 grid size-10 place-items-center rounded-full border border-white/25 bg-black/60 text-2xl text-white backdrop-blur hover:bg-black/85">&times;</button>
      <div className="relative aspect-video max-h-[72vh] overflow-hidden bg-black">
        {promotion.media_type === 'video' && promotion.media_url ? <video src={promotion.media_url} poster={promotion.poster ?? undefined} muted autoPlay loop playsInline controls preload="metadata" className="h-full w-full object-contain" /> : promotion.media_url ? <img src={promotion.media_url} alt={promotion.media_type === 'photo' ? `Foto promocional de ${promotion.creator}` : ''} className={`h-full w-full ${promotion.media_type === 'photo' ? 'object-contain' : 'object-cover'}`} /> : null}
        <span className="absolute left-4 top-4 rounded-full border border-white/20 bg-black/55 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-white backdrop-blur">Canal promocionado</span>
      </div>
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-end sm:justify-between sm:p-6">
        <div className="min-w-0"><p className="text-sm font-medium text-white/65">{promotion.creator} &middot; @{promotion.handle}</p><h2 id="promotion-popup-title" className="mt-1 line-clamp-2 font-display text-2xl font-bold sm:text-3xl">{promotion.title}</h2>{promotion.caption && <p className="mt-2 line-clamp-2 max-w-3xl text-sm text-white/75 sm:text-base">{promotion.caption}</p>}</div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {promotions.length > 1 && <div className="mr-1 flex items-center gap-1"><button type="button" onClick={() => move(-1)} aria-label="Promoción anterior" className="grid size-9 place-items-center rounded-lg border border-white/15 text-lg hover:bg-white/10">&lsaquo;</button><span className="min-w-10 text-center text-xs text-white/65">{promotionIndex % promotions.length + 1}/{promotions.length}</span><button type="button" onClick={() => move(1)} aria-label="Siguiente promoción" className="grid size-9 place-items-center rounded-lg border border-white/15 text-lg hover:bg-white/10">&rsaquo;</button></div>}
          <button type="button" onClick={() => setOpen(false)} className="rounded-xl border border-white/20 px-4 py-2.5 text-sm font-semibold text-white/80 hover:bg-white/10">Ahora no</button>
          <Link to={`/c/${promotion.handle}`} onClick={() => setOpen(false)} className="rounded-xl bg-[#ff3e9d] px-4 py-2.5 text-sm font-bold text-white transition hover:brightness-110">Visitar canal <span aria-hidden="true">&nearr;</span></Link>
        </div>
      </div>
    </section>
  </div>
}
