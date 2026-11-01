import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorNote } from '../../components/ui/EmptyState'
import { useAuth } from '../../context/AuthContext'
import { api } from '../../services/api'
import type { User } from '../../services/types'

type NewUser = { username: string; email: string; password: string; role: User['role'] }
const emptyUser: NewUser = { username: '', email: '', password: '', role: 'fan' }
const fieldClass = 'min-w-0 rounded-xl border border-line bg-bg px-4 py-3'

export function UserManagementPage() {
  const { user } = useAuth()
  const [rows, setRows] = useState<User[]>([])
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)
  const [newUser, setNewUser] = useState<NewUser>(emptyUser)
  const [page, setPage] = useState(1)
  const [hasNext, setHasNext] = useState(false)
  const [passwordTarget, setPasswordTarget] = useState<number | null>(null)
  const [passwordValue, setPasswordValue] = useState('')

  async function load(query = search, pageNumber = page) {
    try {
      const data = await api.get<{ results: User[]; next: string | null }>(`/auth/users/?search=${encodeURIComponent(query)}&page=${pageNumber}`)
      setRows(data.results)
      setHasNext(Boolean(data.next))
      setError('')
    } catch (e) { setError((e as Error).message) }
  }
  useEffect(() => { if (user?.role === 'admin') void load('', 1) }, [user?.role])

  if (user?.role !== 'admin') return <div className="p-6"><ErrorNote message="No tienes acceso a esta sección." /></div>

  async function createUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCreating(true)
    setError('')
    setNotice('')
    try {
      await api.post('/auth/users/', newUser)
      setNewUser(emptyUser)
      setPage(1)
      await load(search, 1)
      setNotice('Usuario creado correctamente.')
    } catch (e) { setError((e as Error).message) }
    finally { setCreating(false) }
  }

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

  async function togglePromotions(account: User) {
    setBusy(account.id)
    try { await api.patch(`/auth/users/${account.id}/`, { promotions_enabled: !account.promotions_enabled }); await load(); setNotice(`Publicidad ${account.promotions_enabled ? 'deshabilitada' : 'habilitada'} para @${account.username}.`) }
    catch (e) { setError((e as Error).message) }
    finally { setBusy(null) }
  }

  async function setPassword(event: React.FormEvent<HTMLFormElement>, account: User) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const password = String(form.get('password') ?? '')
    const confirmation = String(form.get('confirmation') ?? '')
    if (password !== confirmation) { setError('Las contraseñas no coinciden.'); return }
    setBusy(account.id)
    try { const result = await api.post<{ detail: string }>(`/auth/users/${account.id}/reset-password/`, { password }); setNotice(result.detail); setPasswordTarget(null); setPasswordValue('') }
    catch (e) { setError((e as Error).message) }
    finally { setBusy(null) }
  }

  return <section className="mx-auto max-w-5xl p-4 sm:p-8">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-sm text-accent">Administración</p><h1 className="font-display text-3xl font-bold">Gestión de usuarios</h1></div>
      <div className="flex flex-wrap items-center gap-3"><span className="text-sm text-muted">{rows.length} cuentas</span><Link to="/admin/login-history" className="rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-semibold transition hover:border-accent/50 hover:text-accent">Ver inicios de sesión</Link></div>
    </div>

    <form className="my-5 rounded-2xl border border-line bg-surface p-4 sm:p-5" onSubmit={(event) => void createUser(event)}>
      <h2 className="mb-4 text-lg font-bold">Agregar usuario</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <input required autoComplete="off" minLength={3} maxLength={150} value={newUser.username} onChange={(event) => setNewUser({ ...newUser, username: event.target.value })} placeholder="Nombre de usuario" aria-label="Nombre de usuario" className={fieldClass} />
        <input required type="email" autoComplete="off" value={newUser.email} onChange={(event) => setNewUser({ ...newUser, email: event.target.value })} placeholder="Correo electrónico" aria-label="Correo electrónico" className={fieldClass} />
        <input required type="password" autoComplete="new-password" minLength={8} value={newUser.password} onChange={(event) => setNewUser({ ...newUser, password: event.target.value })} placeholder="Contraseña temporal" aria-label="Contraseña temporal" className={fieldClass} />
        <select value={newUser.role} onChange={(event) => setNewUser({ ...newUser, role: event.target.value as User['role'] })} aria-label="Tipo de usuario" className={fieldClass}>
          <option value="fan">Fan</option><option value="creator">Creador</option><option value="admin">Administrador</option>
        </select>
      </div>
      <p className="my-3 text-sm text-muted">Las cuentas de creador reciben un canal inicial que podrán configurar después.</p>
      <button disabled={creating} className="rounded-xl bg-accent px-5 py-3 font-semibold text-on-accent disabled:opacity-50">{creating ? 'Creando…' : 'Crear usuario'}</button>
    </form>

    <form className="my-5 flex gap-2" onSubmit={(event) => { event.preventDefault(); setPage(1); void load(search, 1) }}>
      <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar usuario o correo" className="min-w-0 flex-1 rounded-xl border border-line bg-surface px-4 py-3" />
      <button className="rounded-xl bg-accent px-4 font-semibold text-on-accent">Buscar</button>
    </form>
    {error && <div className="mb-4"><ErrorNote message={error} /></div>}
    {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{notice}</p>}
    <div className="overflow-hidden rounded-2xl border border-line">
      {rows.map((account) => <article key={account.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface p-4 last:border-0">
        <div className="min-w-0"><p className="truncate font-semibold">{account.username} <span className="ml-2 text-xs font-normal text-muted">{account.role}</span></p><p className="truncate text-sm text-muted">{account.email}</p></div>
        <div className="flex flex-wrap items-center gap-2"><select aria-label={`Rol de ${account.username}`} value={account.role} disabled={busy === account.id} onChange={(event) => void changeRole(account, event.target.value as User['role'])} className="rounded-lg border border-line bg-bg px-2 py-2 text-xs"><option value="fan">Fan</option><option value="creator">Creador</option><option value="admin">Admin</option></select><span className={`text-xs ${account.is_active ? 'text-emerald-400' : 'text-accent'}`}>{account.is_active ? 'Activa' : 'Suspendida'}</span><button disabled={busy === account.id} onClick={() => void toggle(account)} className="rounded-lg border border-line px-3 py-2 text-sm disabled:opacity-50">{busy === account.id ? 'Guardando…' : account.is_active ? 'Suspender' : 'Reactivar'}</button><button disabled={busy === account.id} onClick={() => { setPasswordTarget(passwordTarget === account.id ? null : account.id); setPasswordValue('') }} className="rounded-lg border border-line px-3 py-2 text-sm disabled:opacity-50">Administrar contraseña</button>{account.role === 'creator' && <button disabled={busy === account.id} onClick={() => void togglePromotions(account)} className="rounded-lg border border-line px-3 py-2 text-sm disabled:opacity-50">Publicidad: {account.promotions_enabled ? 'habilitada' : 'deshabilitada'}</button>}</div>
        {passwordTarget === account.id && <form onSubmit={(event) => void setPassword(event, account)} className="grid w-full gap-2 rounded-xl border border-line bg-bg p-3 sm:grid-cols-[1fr_1fr_auto]"><input name="password" type="password" minLength={8} required autoComplete="new-password" value={passwordValue} onChange={(event) => setPasswordValue(event.target.value)} placeholder="Nueva contraseña temporal" className={fieldClass} /><input name="confirmation" type="password" minLength={8} required autoComplete="new-password" placeholder="Confirmar contraseña" className={fieldClass} /><button disabled={busy === account.id} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-on-accent">Guardar</button><p className="text-xs text-muted sm:col-span-3">Al guardar se cerrarán las sesiones y se revocarán los tokens actuales de esta cuenta.</p></form>}
      </article>)}
      {rows.length === 0 && !error && <p className="p-6 text-sm text-muted">No hay cuentas que coincidan.</p>}
    </div>
    <div className="mt-4 flex items-center justify-end gap-2">
      <button disabled={page <= 1} onClick={() => { const next = page - 1; setPage(next); void load(search, next) }} className="rounded-lg border border-line px-3 py-2 text-sm disabled:opacity-40">Anterior</button>
      <span className="text-sm text-muted">Página {page}</span>
      <button disabled={!hasNext} onClick={() => { const next = page + 1; setPage(next); void load(search, next) }} className="rounded-lg border border-line px-3 py-2 text-sm disabled:opacity-40">Siguiente</button>
    </div>
  </section>
}
