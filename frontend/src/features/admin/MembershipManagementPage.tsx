import { useEffect, useState } from 'react'
import { ErrorNote } from '../../components/ui/EmptyState'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../services/api'
import type { Paginated } from '../../services/types'
import { formatDate } from '../../utils/format'

type Membership = { id: number; fan: string; creator: string; creator_name: string; tier_name: string; status: 'active' | 'cancelled' | 'expired'; started_at: string; current_period_end: string }

export function MembershipManagementPage() {
  const { user } = useAuth()
  const [rows, setRows] = useState<Membership[]>([])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('')
  const [busy, setBusy] = useState<number | null>(null)
  const [error, setError] = useState('')

  async function load() {
    try {
      const result = await api.get<Paginated<Membership>>(`/subscriptions/admin/?search=${encodeURIComponent(search)}&status=${filter}`)
      setRows(result.results)
      setError('')
    } catch (e) { setError((e as Error).message) }
  }
  useEffect(() => { if (user?.role === 'admin') void load() }, [user?.role, filter])

  async function cancel(id: number) {
    setBusy(id)
    try { await api.post(`/subscriptions/${id}/admin-cancel/`, {}); await load() }
    catch (e) { setError((e as Error).message) }
    finally { setBusy(null) }
  }

  if (user?.role !== 'admin') return <div className="p-6"><ErrorNote message="No tienes acceso a esta sección." /></div>
  return <section className="mx-auto max-w-6xl p-4 sm:p-8">
    <p className="text-sm text-accent">Administración</p><h1 className="font-display text-3xl font-bold">Todas las membresías</h1>
    <p className="mt-2 text-sm text-muted">Consulta las membresías de fans y revoca de inmediato el acceso cuando sea necesario.</p>
    <form onSubmit={(event) => { event.preventDefault(); void load() }} className="my-5 flex flex-wrap gap-2">
      <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar fan, creadora o plan" className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-4 py-3" />
      <select value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filtrar por estado" className="rounded-xl border border-line bg-surface px-3 py-3"><option value="">Todos los estados</option><option value="active">Activas</option><option value="cancelled">Canceladas</option><option value="expired">Vencidas</option></select>
      <button className="rounded-xl bg-accent px-5 py-3 font-semibold text-on-accent">Buscar</button>
    </form>
    {error && <div className="mb-4"><ErrorNote message={error} /></div>}
    <div className="overflow-hidden rounded-2xl border border-line">{rows.map((row) => <article key={row.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface p-4 last:border-0">
      <div><p className="font-semibold">@{row.fan} → @{row.creator} · {row.tier_name}</p><p className="text-sm text-muted">{row.creator_name} · Inicio {formatDate(row.started_at)} · Hasta {formatDate(row.current_period_end)}</p></div>
      <div className="flex items-center gap-3"><span className={`rounded-full px-3 py-1 text-xs ${row.status === 'active' ? 'bg-emerald-400/10 text-emerald-400' : 'bg-bg text-muted'}`}>{row.status === 'active' ? 'Activa' : row.status === 'cancelled' ? 'Cancelada' : 'Vencida'}</span>{row.status === 'active' && <button disabled={busy === row.id} onClick={() => void cancel(row.id)} className="rounded-lg border border-line px-3 py-2 text-sm disabled:opacity-50">{busy === row.id ? 'Procesando…' : 'Revocar acceso'}</button>}</div>
    </article>)}{rows.length === 0 && <p className="p-6 text-sm text-muted">No hay membresías para mostrar.</p>}</div>
  </section>
}
