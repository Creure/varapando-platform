import { useEffect, useState } from 'react'
import { ErrorNote } from '../../components/ui/EmptyState'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../services/api'
import type { User } from '../../services/types'

export function UserManagementPage() {
  const { user } = useAuth()
  const [rows, setRows] = useState<User[]>([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState<number | null>(null)
  const [page, setPage] = useState(1)
  const [hasNext, setHasNext] = useState(false)

  async function load(query = search, pageNumber = page) {
    try {
      const data = await api.get<{ results: User[]; next: string | null }>(`/auth/users/?search=${encodeURIComponent(query)}&page=${pageNumber}`)
      setRows(data.results)
      setHasNext(Boolean(data.next))
      setError('')
    } catch (e) { setError((e as Error).message) }
  }
  useEffect(() => { if (user?.role === 'admin') void load('') }, [user?.role])

  if (user?.role !== 'admin') return <div className="p-6"><ErrorNote message="No tienes acceso a esta secci?n." /></div>

  async function toggle(account: User) {
    setBusy(account.id)
    try { await api.patch(`/auth/users/${account.id}/`, { is_active: !account.is_active }); await load() }
    catch (e) { setError((e as Error).message) }
    finally { setBusy(null) }
  }

  async function changeRole(account: User, role: User['role']) {
    setBusy(account.id)
    try { await api.patch(`/auth/users/${account.id}/`, { role }); await load() }
    catch (e) { setError((e as Error).message) }
    finally { setBusy(null) }
  }

  return <section className="mx-auto max-w-5xl p-4 sm:p-8">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-sm text-accent">Administraci?n</p><h1 className="font-display text-3xl font-bold">Gesti?n de usuarios</h1></div>
      <span className="text-sm text-muted">{rows.length} cuentas</span>
    </div>
    <form className="my-5 flex gap-2" onSubmit={(event) => { event.preventDefault(); setPage(1); void load(search, 1) }}>
      <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar usuario o correo" className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-4 py-3" />
      <button className="rounded-xl bg-accent px-4 font-semibold text-on-accent">Buscar</button>
    </form>
    {error && <div className="mb-4"><ErrorNote message={error} /></div>}
    <div className="overflow-hidden rounded-2xl border border-line">
      {rows.map((account) => <article key={account.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface p-4 last:border-0">
        <div className="min-w-0"><p className="truncate font-semibold">{account.username} <span className="ml-2 text-xs font-normal text-muted">{account.role}</span></p><p className="truncate text-sm text-muted">{account.email}</p></div>
        <div className="flex flex-wrap items-center gap-2"><select aria-label={`Rol de ${account.username}`} value={account.role} disabled={busy === account.id} onChange={(event) => void changeRole(account, event.target.value as User['role'])} className="rounded-lg border border-line bg-bg px-2 py-2 text-xs"><option value="fan">Fan</option><option value="creator">Creadora</option><option value="admin">Admin</option></select><span className={`text-xs ${account.is_active ? 'text-emerald-400' : 'text-accent'}`}>{account.is_active ? 'Activa' : 'Suspendida'}</span><button disabled={busy === account.id} onClick={() => void toggle(account)} className="rounded-lg border border-line px-3 py-2 text-sm disabled:opacity-50">{busy === account.id ? 'Guardando?' : account.is_active ? 'Suspender' : 'Reactivar'}</button></div>
      </article>)}
      {rows.length === 0 && !error && <p className="p-6 text-sm text-muted">No hay cuentas que coincidan.</p>}
    </div>
    <div className="mt-4 flex items-center justify-end gap-2">
      <button disabled={page <= 1} onClick={() => { const next = page - 1; setPage(next); void load(search, next) }} className="rounded-lg border border-line px-3 py-2 text-sm disabled:opacity-40">Anterior</button>
      <span className="text-sm text-muted">P?gina {page}</span>
      <button disabled={!hasNext} onClick={() => { const next = page + 1; setPage(next); void load(search, next) }} className="rounded-lg border border-line px-3 py-2 text-sm disabled:opacity-40">Siguiente</button>
    </div>
  </section>
}
