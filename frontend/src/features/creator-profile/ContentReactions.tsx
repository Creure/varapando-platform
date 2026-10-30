import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../services/api'

type Stats = { liked: boolean; likes_count: number; rating_average: number; rating_count: number; my_rating: number | null }
type InitialStats = Omit<Stats, 'liked'> & { liked_by_me: boolean }

export function ContentReactions({ kind, id, creator, initial }: { kind: 'photo' | 'video'; id: number; creator: string; initial: InitialStats }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [stats, setStats] = useState<Stats>({ liked: initial.liked_by_me, likes_count: initial.likes_count, rating_average: initial.rating_average, rating_count: initial.rating_count, my_rating: initial.my_rating })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const ownContent = user?.handle === creator
  const base = `/${kind === 'photo' ? 'photos' : 'videos'}/${id}`

  async function update(action: 'like' | 'rating', stars?: number) {
    if (!user) return navigate('/login')
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const path = `${base}/${action}/`
      const result = action === 'like' && stats.liked
        ? await api.delete<Stats>(path)
        : await api.post<Stats>(path, action === 'rating' ? { stars } : undefined)
      setStats(result)
    } catch (error) {
      setMessage((error as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line px-3 py-3 text-sm">
      <button type="button" disabled={busy || ownContent} onClick={() => void update('like')} aria-pressed={stats.liked} className={`font-semibold ${stats.liked ? 'text-accent' : 'text-muted hover:text-ink'}`}>
        {stats.liked ? '♥ Me gusta' : '♡ Me gusta'} <span className="ml-1 text-xs">{stats.likes_count}</span>
      </button>
      <div className="flex items-center gap-1" aria-label={`Promedio ${Number(stats.rating_average).toFixed(1)} de 5 estrellas; ${stats.rating_count} calificaciones`}>
        <span className="mr-1 text-xs text-muted">Calificar</span>
        {[1, 2, 3, 4, 5].map(star => <button key={star} type="button" disabled={busy || ownContent} onClick={() => void update('rating', star)} aria-label={`${star} estrellas`} aria-pressed={stats.my_rating === star} className={`text-lg leading-none ${star <= Math.round(Number(stats.rating_average)) ? 'text-amber-400' : 'text-muted/50'} ${stats.my_rating === star ? 'drop-shadow-[0_0_4px_rgba(251,191,36,.8)]' : ''}`}>★</button>)}
        <span className="ml-1 text-xs text-muted">{Number(stats.rating_average).toFixed(1)} ({stats.rating_count})</span>
      </div>
      {message && <span role="status" className="w-full text-xs text-accent">{message}</span>}
    </div>
  )
}
