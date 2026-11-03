import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'

type Comment = { id: number; author_name: string; text: string; created_at: string }

export function ContentComments({ kind, id, onCountChange }: { kind: 'photo' | 'video'; id: number; onCountChange?: (count: number) => void }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const endpoint = `/${kind === 'photo' ? 'photos' : 'videos'}/${id}/comments/`
  const { data, error, loading, reload } = useAsync(() => api.get<Comment[]>(endpoint), [endpoint])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (data) onCountChange?.(data.length)
  }, [data, onCountChange])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!user) return navigate('/login')
    const form = event.currentTarget
    const text = String(new FormData(form).get('text') ?? '')
    setBusy(true)
    setMessage('')
    try {
      await api.post(endpoint, { text })
      form.reset()
      reload()
    } catch (err) {
      setMessage((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex h-full min-h-[14rem] flex-col" aria-label="Comentarios">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain py-3">
        {loading && <div className="space-y-4 py-2" aria-label="Cargando comentarios"><div className="h-14 animate-pulse rounded-2xl bg-bg/80" /><div className="h-16 animate-pulse rounded-2xl bg-bg/80" /><div className="h-12 animate-pulse rounded-2xl bg-bg/80" /></div>}
        {error && <div role="alert" className="rounded-2xl border border-line bg-bg/60 px-4 py-3 text-sm text-muted"><p>No se pudieron cargar los comentarios.</p><button type="button" onClick={reload} className="mt-2 font-semibold text-accent">Intentar de nuevo</button></div>}
        {!loading && !error && data?.length === 0 && <div className="grid min-h-52 place-items-center px-5 text-center"><div><span className="mx-auto grid size-12 place-items-center rounded-2xl bg-accent/10 text-accent"><CommentIcon /></span><p className="mt-3 text-sm font-semibold">La conversación empieza aquí</p><p className="mt-1 text-xs leading-5 text-muted">Sé la primera persona en dejar un comentario.</p></div></div>}
        {!!data?.length && <ul className="space-y-3">
          {data.map(comment => <li key={comment.id} className="flex items-start gap-2.5">
            <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full border border-line bg-bg text-xs font-bold uppercase text-accent">{comment.author_name.trim().slice(0, 1) || '?'}</span>
            <div className="min-w-0 flex-1 rounded-2xl border border-line/70 bg-bg/55 px-3.5 py-2.5">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5"><span className="text-xs font-bold text-ink">{comment.author_name}</span><time dateTime={comment.created_at} className="text-[10px] text-muted">{new Date(comment.created_at).toLocaleDateString('es', { day: 'numeric', month: 'short' })}</time></div>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-5 text-ink/90">{comment.text}</p>
            </div>
          </li>)}
        </ul>}
      </div>
      <div className="shrink-0 border-t border-line bg-surface px-1 pt-3">
        {message && <p role="status" className="mb-2 px-2 text-xs text-accent">{message}</p>}
        <form onSubmit={(event) => void submit(event)} className="flex items-center gap-2 pb-[max(.75rem,env(safe-area-inset-bottom))]">
          {user?.profile_image ? <img src={user.profile_image} alt="" className="size-9 shrink-0 rounded-full border border-line object-cover" /> : <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-accent/10 text-xs font-bold text-accent">{user?.username.slice(0, 1).toUpperCase() ?? '?'}</span>}
          <input name="text" maxLength={1000} required aria-label="Escribe un comentario" placeholder={user ? 'Añade un comentario…' : 'Inicia sesión para comentar'} className="min-h-12 min-w-0 flex-1 rounded-full border border-line bg-bg px-4 text-base outline-none transition placeholder:text-sm placeholder:text-muted focus:border-accent/60 focus:ring-2 focus:ring-accent/15" />
          <button type="submit" disabled={busy} aria-label={busy ? 'Enviando comentario' : 'Enviar comentario'} className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-on-accent shadow-lg shadow-accent/20 transition hover:brightness-105 active:scale-95 disabled:opacity-50"><SendIcon /></button>
        </form>
      </div>
    </section>
  )
}

function CommentIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-6"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.3-3A7.5 7.5 0 1 1 20 11.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/><path d="M8.5 11.5h.01m3.49 0h.01m3.49 0h.01" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/></svg>
}

function SendIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-5"><path d="m21 3-7.2 18-3.2-7.6L3 10.2 21 3Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/><path d="m10.6 13.4 4.1-4.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
}
