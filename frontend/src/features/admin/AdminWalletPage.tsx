import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { ErrorNote, Skeleton } from '../../components/ui/EmptyState'
import { ProtectedReceipt } from '../../components/ui/ProtectedReceipt'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { BalanceAuditEntry, PlatformBankDetails, RechargeRequest, User } from '../../services/types'
import { formatDate } from '../../utils/format'

const blankBank = { bank_name: '', holder_name: '', account_type: '', account_number: '', instructions: '' }
const field = 'w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm'

export function AdminWalletPage() {
  const { user } = useAuth()
  const bank = useAsync(() => api.get<PlatformBankDetails | null>('/wallet/bank-details/'), [user?.id])
  const requests = useAsync(() => api.get<RechargeRequest[]>('/wallet/admin/recharges/'), [user?.id])
  const audit = useAsync(() => api.get<BalanceAuditEntry[]>('/wallet/admin/audit/'), [user?.id])
  const [bankForm, setBankForm] = useState(blankBank)
  const [bankBusy, setBankBusy] = useState(false)
  const [busyRequest, setBusyRequest] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [adjustBusy, setAdjustBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [userQuery, setUserQuery] = useState('')
  const [userResults, setUserResults] = useState<User[]>([])
  const [selectedUser, setSelectedUser] = useState<User | null>(null)
  const [userSearchLoading, setUserSearchLoading] = useState(false)
  const [userSearchOpen, setUserSearchOpen] = useState(false)

  useEffect(() => {
    const query = userQuery.trim()
    if (selectedUser || query.length < 2) { setUserResults([]); setUserSearchLoading(false); return }
    let active = true
    const timer = window.setTimeout(() => {
      setUserSearchLoading(true)
      api.get<{ results: User[]; next: string | null }>(`/auth/users/?search=${encodeURIComponent(query)}&page=1`)
        .then((data) => { if (active) setUserResults(data.results) })
        .catch(() => { if (active) setUserResults([]) })
        .finally(() => { if (active) setUserSearchLoading(false) })
    }, 250)
    return () => { active = false; window.clearTimeout(timer) }
  }, [userQuery, selectedUser])

  useEffect(() => {
    if (bank.data) setBankForm({ bank_name: bank.data.bank_name, holder_name: bank.data.holder_name, account_type: bank.data.account_type, account_number: '', instructions: bank.data.instructions })
  }, [bank.data])

  if (user?.role !== 'admin') return <Navigate to="/" replace />

  async function saveBank(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBankBusy(true); setError(''); setNotice('')
    try {
      await api.put('/wallet/bank-details/', bankForm)
      setNotice('Datos bancarios guardados; ya se muestran en los monederos.')
      bank.reload()
    } catch (e) { setError((e as Error).message) }
    finally { setBankBusy(false) }
  }

  async function removeBank() {
    if (!window.confirm('¿Quitar los datos bancarios visibles para los usuarios?')) return
    setBankBusy(true); setError(''); setNotice('')
    try { await api.delete('/wallet/bank-details/'); setBankForm(blankBank); setNotice('Datos bancarios eliminados.'); bank.reload() }
    catch (e) { setError((e as Error).message) }
    finally { setBankBusy(false) }
  }

  async function review(item: RechargeRequest, decision: 'approve' | 'reject') {
    setBusyRequest(item.id); setError(''); setNotice('')
    try {
      await api.post(`/wallet/admin/recharges/${item.id}/review/`, { decision, review_note: notes[item.id] ?? '' })
      setNotice(decision === 'approve' ? `Se agregaron ${item.credits.toLocaleString('es-DO')} monedas a ${item.username}.` : 'Solicitud de recarga rechazada.')
      requests.reload(); audit.reload()
    } catch (e) { setError((e as Error).message) }
    finally { setBusyRequest(null) }
  }

  async function adjustBalance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setAdjustBusy(true); setError(''); setNotice('')
    const form = event.currentTarget
    const data = new FormData(form)
    try {
      const result = await api.post<{ username: string; balance: number }>('/wallet/admin/adjust/', {
        username: selectedUser?.username ?? '', direction: data.get('direction'), amount: Number(data.get('amount')), reason: data.get('reason'),
      })
      setNotice(`Saldo de ${result.username}: ${result.balance.toLocaleString('es-DO')} monedas.`)
      form.reset(); setSelectedUser(null); setUserQuery(''); setUserSearchOpen(false); audit.reload()
    } catch (e) { setError((e as Error).message) }
    finally { setAdjustBusy(false) }
  }

  return <div className="mx-auto max-w-5xl space-y-8 p-4 sm:p-8">
    <header><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Administración</p><h1 className="mt-1 font-display text-3xl font-bold">Saldo y transferencias</h1><p className="mt-2 text-sm text-muted">Configura la cuenta bancaria, revisa comprobantes y registra cada ajuste del saldo.</p></header>
    {error && <ErrorNote message={error} />}{notice && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{notice}</p>}

    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="font-display text-xl font-bold">Datos bancarios para recargas</h2><p className="mt-1 text-sm text-muted">Estos datos se muestran a usuarios autenticados en Monedero.</p>
      {bank.error && <div className="mt-3"><ErrorNote message={bank.error} /></div>}
      <form onSubmit={(event) => void saveBank(event)} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Banco<input required maxLength={80} value={bankForm.bank_name} onChange={(e) => setBankForm({ ...bankForm, bank_name: e.target.value })} className={field} /></label>
        <label className="text-sm">Titular de la cuenta<input required maxLength={120} value={bankForm.holder_name} onChange={(e) => setBankForm({ ...bankForm, holder_name: e.target.value })} className={field} /></label>
        <label className="text-sm">Tipo de cuenta<input maxLength={40} value={bankForm.account_type} onChange={(e) => setBankForm({ ...bankForm, account_type: e.target.value })} placeholder="Ahorros, corriente…" className={field} /></label>
        <label className="text-sm">Número de cuenta o teléfono<input required maxLength={40} value={bankForm.account_number} onChange={(e) => setBankForm({ ...bankForm, account_number: e.target.value })} className={field} /></label>
        <label className="text-sm sm:col-span-2">Instrucciones<textarea maxLength={300} rows={2} value={bankForm.instructions} onChange={(e) => setBankForm({ ...bankForm, instructions: e.target.value })} className={field} /></label>
        <div className="flex flex-wrap gap-2 sm:col-span-2"><Button type="submit" busy={bankBusy}>Guardar cuenta</Button>{bank.data && <Button type="button" variant="quiet" disabled={bankBusy} onClick={() => void removeBank()}>Quitar datos</Button>}</div>
      </form>
    </section>

    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Revisión</p><h2 className="mt-1 font-display text-xl font-bold">Comprobantes de transferencia</h2></div><Button variant="quiet" onClick={() => requests.reload()}>Actualizar</Button></div>
      {requests.loading && <Skeleton className="mt-4 h-28" />}{requests.error && <div className="mt-3"><ErrorNote message={requests.error} /></div>}
      {requests.data?.filter((item) => item.status === 'pending').length === 0 && <p className="mt-4 text-sm text-muted">No hay comprobantes pendientes.</p>}
      <div className="mt-4 space-y-4">{requests.data?.filter((item) => item.status === 'pending').map((item) => <article key={item.id} className="rounded-xl border border-line bg-bg/50 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-semibold">{item.username} · {item.credits.toLocaleString('es-DO')} monedas</h3><p className="mt-1 text-xs text-muted">Enviado {formatDate(item.created_at)}{item.transfer_reference && ` · Ref. ${item.transfer_reference}`}</p>{item.note && <p className="mt-2 text-sm">{item.note}</p>}</div><span className="text-xs text-amber-300">Pendiente</span></div>
        <div className="mt-3"><ProtectedReceipt src={item.receipt_url} /></div>
        <label className="mt-3 block text-sm">Nota de revisión<input maxLength={300} value={notes[item.id] ?? ''} onChange={(e) => setNotes({ ...notes, [item.id]: e.target.value })} className={`${field} mt-1`} /></label>
        <div className="mt-3 flex flex-wrap gap-2"><Button busy={busyRequest === item.id} onClick={() => void review(item, 'approve')}>Aprobar y agregar saldo</Button><Button variant="quiet" disabled={busyRequest === item.id} onClick={() => void review(item, 'reject')}>Rechazar</Button></div>
      </article>)}</div>
    </section>

    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Registro contable</p><h2 className="mt-1 font-display text-xl font-bold">Agregar o quitar saldo</h2><p className="mt-1 text-sm text-muted">Cada ajuste queda registrado con el administrador, la cuenta, la cantidad, la fecha y el motivo. Los movimientos no se pueden borrar.</p>
      <form onSubmit={(event) => void adjustBalance(event)} className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="relative">
          <label htmlFor="balance-user-search" className="text-sm font-medium">Buscar usuario</label>
          {selectedUser ? <div className="mt-1.5 flex items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/5 px-4 py-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{selectedUser.username}</p><p className="truncate text-xs text-muted">{selectedUser.email} | {selectedUser.role}</p></div><button type="button" onClick={() => { setSelectedUser(null); setUserQuery(''); setUserSearchOpen(true) }} className="shrink-0 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-muted hover:text-ink">Cambiar</button></div> : <input id="balance-user-search" value={userQuery} onFocus={() => setUserSearchOpen(true)} onChange={(event) => { setUserQuery(event.target.value); setUserSearchOpen(true) }} autoComplete="off" placeholder="Nombre, usuario o correo" className={`${field} mt-1.5 w-full`} aria-autocomplete="list" aria-expanded={userSearchOpen} />}
          {!selectedUser && userSearchOpen && userQuery.trim().length >= 2 && <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-64 overflow-y-auto rounded-xl border border-line bg-surface p-1 shadow-2xl">{userSearchLoading ? <p className="px-3 py-2.5 text-sm text-muted">Buscando usuarios...</p> : userResults.length ? userResults.map((account) => <button type="button" key={account.id} onMouseDown={(event) => event.preventDefault()} onClick={() => { setSelectedUser(account); setUserQuery(account.username); setUserSearchOpen(false) }} className="flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-bg"><span className="min-w-0"><span className="block truncate text-sm font-semibold">{account.username}</span><span className="block truncate text-xs text-muted">{account.email}</span></span><span className="shrink-0 rounded-full border border-line px-2 py-1 text-[10px] uppercase text-muted">{account.role}</span></button>) : <p className="px-3 py-2.5 text-sm text-muted">No se encontraron usuarios.</p>}</div>}
          {!selectedUser && <p className="mt-1.5 text-xs text-muted">Escribe al menos 2 caracteres y selecciona una cuenta de la lista.</p>}
        </div>
        <label className="text-sm font-medium">Tipo de ajuste<select name="direction" className={`${field} mt-1.5 w-full`}><option value="add">Agregar monedas</option><option value="remove">Quitar monedas</option></select></label>
        <label className="text-sm font-medium">Cantidad de monedas<input name="amount" type="number" min="1" max="1000000000" required placeholder="Ej. 500" className={`${field} mt-1.5 w-full`} /></label>
        <label className="text-sm font-medium">Motivo<textarea name="reason" required maxLength={300} rows={2} placeholder="Describe el motivo del ajuste" className={`${field} mt-1.5 w-full resize-y`} /></label>
        <Button type="submit" busy={adjustBusy} disabled={!selectedUser || adjustBusy} className="sm:col-span-2">Guardar ajuste</Button>
      </form>
      <div className="mt-6"><h3 className="font-semibold">Últimos ajustes manuales</h3>{audit.loading && <Skeleton className="mt-3 h-20" />}{audit.error && <div className="mt-3"><ErrorNote message={audit.error} /></div>}{audit.data?.length === 0 && <p className="mt-2 text-sm text-muted">Todavía no hay ajustes manuales.</p>}
        {audit.data && audit.data.length > 0 && <ul className="mt-3 divide-y divide-line rounded-xl border border-line">{audit.data.map((row, index) => <li key={`${row.created_at}-${index}`} className="flex flex-wrap justify-between gap-2 p-3 text-sm"><span><strong>{row.username}</strong> · {row.metadata.direction === 'add' ? 'Agregó' : 'Quitó'} {Math.abs(row.amount).toLocaleString('es-DO')} monedas · {row.metadata.reason}<span className="block text-xs text-muted">Por {row.metadata.actor_username} · {formatDate(row.created_at)}</span></span><span className={row.amount > 0 ? 'text-emerald-400' : 'text-accent'}>{row.amount > 0 ? '+' : ''}{row.amount.toLocaleString('es-DO')}</span></li>)}</ul>}
      </div>
    </section>
  </div>
}
