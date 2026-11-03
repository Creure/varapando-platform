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
    <section className="border-t border-line px-3 py-3" aria-label="Comentarios">
      <h4 className="text-sm font-semibold">Comentarios {data ? `(${data.length})` : ''}</h4>
      {loading && <p className="mt-2 text-xs text-muted">Cargando comentarios…</p>}
      {error && <p className="mt-2 text-xs text-muted">No se pudieron cargar los comentarios.</p>}
      {!loading && data?.length === 0 && <p className="mt-2 text-xs text-muted">Todavía no hay comentarios.</p>}
      {!!data?.length && <ul className="mt-2 max-h-40 space-y-2 overflow-y-auto">
        {data.map(comment => <li key={comment.id} className="text-xs">
          <span className="font-semibold">{comment.author_name}</span><span className="text-muted"> · {new Date(comment.created_at).toLocaleDateString('es')}</span>
          <p className="mt-0.5 whitespace-pre-wrap break-words text-muted">{comment.text}</p>
        </li>)}
      </ul>}
      <form onSubmit={(event) => void submit(event)} className="mt-3 flex gap-2">
        <input name="text" maxLength={1000} required aria-label="Escribe un comentario" placeholder={user ? 'Escribe un comentario…' : 'Inicia sesión para comentar'} className="min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 py-2 text-xs" />
        <button type="submit" disabled={busy} className="rounded-lg bg-accent px-3 py-2 text-xs font-semibold text-on-accent disabled:opacity-50">{busy ? 'Enviando…' : 'Enviar'}</button>
      </form>
      {message && <p role="status" className="mt-2 text-xs text-accent">{message}</p>}
    </section>
  )
}
