import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { ErrorNote, Skeleton } from '../../components/ui/EmptyState'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../services/api'
import type { LoginHistoryEntry } from '../../services/types'

interface LoginHistoryPageData {
  count: number
  next: string | null
  previous: string | null
  results: LoginHistoryEntry[]
}

export function AdminLoginHistoryPage() {
  const { user } = useAuth()
  const [data, setData] = useState<LoginHistoryPageData | null>(null)
  const [page, setPage] = useState(1)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (user?.role !== 'admin') return
    let active = true
    setLoading(true)
    const params = new URLSearchParams({ page: String(page) })
    if (search) params.set('search', search)
    void api.get<LoginHistoryPageData>(`/auth/login-history/?${params.toString()}`)
      .then(result => { if (active) { setData(result); setError('') } })
      .catch((reason: unknown) => { if (active) setError((reason as Error).message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [user?.role, page, search])

  if (user?.role !== 'admin') return <Navigate to="/" replace />

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPage(1)
    setSearch(searchInput.trim())
  }

  return <section className="mx-auto max-w-6xl space-y-5 p-4 sm:p-8">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Administración · Seguridad</p>
        <h1 className="mt-1 font-display text-3xl font-bold">Inicios de sesión</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Consulta los accesos exitosos y la dirección IP registrada para cada cuenta.</p>
      </div>
      <span className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted">{data?.count ?? 0} accesos</span>
    </header>

    <form onSubmit={submitSearch} className="flex flex-col gap-2 sm:flex-row">
      <input value={searchInput} onChange={event => setSearchInput(event.target.value)} placeholder="Buscar por usuario, correo o IP" aria-label="Buscar por usuario, correo o IP" className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-4 py-3 text-sm outline-none focus:border-accent" />
      <button className="rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-on-accent">Buscar</button>
    </form>

    {error && <ErrorNote message={error} />}
    <p className="rounded-xl border border-line bg-surface/60 px-4 py-3 text-xs leading-5 text-muted">El registro comienza con los accesos realizados desde la activación de esta función.</p>
    {loading && !data && <Skeleton className="h-56 rounded-2xl" />}
    {!loading && data?.results.length === 0 && <div className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-muted">No hay accesos que coincidan con la búsqueda.</div>}

    {!!data?.results.length && <>
      <div className="hidden overflow-hidden rounded-2xl border border-line md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface text-xs uppercase tracking-wide text-muted"><tr><th className="px-5 py-3 font-semibold">Usuario</th><th className="px-5 py-3 font-semibold">Dirección IP</th><th className="px-5 py-3 font-semibold">Fecha y hora</th></tr></thead>
          <tbody>{data.results.map(entry => <tr key={entry.id} className="border-t border-line bg-bg/40">
            <td className="px-5 py-4"><p className="font-semibold">{entry.username}</p><p className="mt-0.5 text-xs text-muted">{entry.email}</p></td>
            <td className="px-5 py-4"><code className="rounded-md bg-surface px-2 py-1 font-mono text-xs">{entry.ip_address ?? 'No disponible'}</code></td>
            <td className="px-5 py-4 text-muted">{new Date(entry.created_at).toLocaleString()}</td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className="grid gap-3 md:hidden">
        {data.results.map(entry => <article key={entry.id} className="rounded-2xl border border-line bg-surface p-4">
          <p className="font-semibold">{entry.username}</p><p className="mt-0.5 break-all text-xs text-muted">{entry.email}</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs"><code className="rounded-md bg-bg px-2 py-1 font-mono">{entry.ip_address ?? 'No disponible'}</code><time className="text-muted">{new Date(entry.created_at).toLocaleString()}</time></div>
        </article>)}
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-muted">Página {page}</span>
        <div className="flex gap-2">
          <button type="button" disabled={!data.previous || loading} onClick={() => setPage(current => Math.max(1, current - 1))} className="rounded-xl border border-line px-4 py-2 text-sm disabled:opacity-40">Anterior</button>
          <button type="button" disabled={!data.next || loading} onClick={() => setPage(current => current + 1)} className="rounded-xl border border-line px-4 py-2 text-sm disabled:opacity-40">Siguiente</button>
        </div>
      </div>
    </>}
  </section>
}
