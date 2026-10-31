import { useEffect, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { ErrorNote, Skeleton } from '../../components/ui/EmptyState'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { AdminCardCheckoutPage, AdminLedgerPage, BalanceAuditEntry, User } from '../../services/types'
import { formatCredits, formatDate } from '../../utils/format'

const field = 'w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm'

export function AdminWalletPage() {
  const { user } = useAuth()
  const audit = useAsync(() => api.get<BalanceAuditEntry[]>('/wallet/admin/audit/'), [user?.id])
  const [ledgerPage, setLedgerPage] = useState(1)
  const ledger = useAsync(() => api.get<AdminLedgerPage>(`/wallet/admin/transactions/?page=${ledgerPage}`), [user?.id, ledgerPage])
  const [paymentPage, setPaymentPage] = useState(1)
  const payments = useAsync(() => api.get<AdminCardCheckoutPage>(`/wallet/admin/card-checkouts/?page=${paymentPage}`), [user?.id, paymentPage])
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

  if (user?.role !== 'admin') return <Navigate to="/" replace />

  async function adjustBalance(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setAdjustBusy(true); setError(''); setNotice('')
    const form = event.currentTarget
    const data = new FormData(form)
    try {
      const result = await api.post<{ username: string; balance: number }>('/wallet/admin/adjust/', {
        username: selectedUser?.username ?? '', direction: data.get('direction'), amount: Number(data.get('amount')), reason: data.get('reason'),
      })
      setNotice(`Saldo de ${result.username}: ${result.balance.toLocaleString('es-DO')} monedas.`)
      form.reset(); setSelectedUser(null); setUserQuery(''); setUserSearchOpen(false); audit.reload(); ledger.reload()
    } catch (e) { setError((e as Error).message) }
    finally { setAdjustBusy(false) }
  }

  return <div className="mx-auto max-w-5xl space-y-8 p-4 sm:p-8">
    <header><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Administración</p><h1 className="mt-1 font-display text-3xl font-bold">Administrar saldo</h1><p className="mt-2 text-sm text-muted">Ajusta saldos de usuarios y consulta el registro de cambios.</p></header>
    {error && <ErrorNote message={error} />}{notice && <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">{notice}</p>}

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
    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Conciliación de pagos</p><h2 className="mt-1 font-display text-xl font-bold">Pagos y monedas acreditadas</h2><p className="mt-1 text-sm text-muted">Compara el estado del checkout con las monedas realmente registradas en el libro contable.</p></div>{payments.data && <span className="text-xs text-muted">{payments.data.count.toLocaleString('es-DO')} pagos</span>}</div>
      {payments.loading && <Skeleton className="mt-4 h-28" />}
      {payments.error && <div className="mt-4"><ErrorNote message={payments.error} /></div>}
      {payments.data?.results.length === 0 && !payments.loading && <p className="mt-4 text-sm text-muted">Todavía no hay pagos con tarjeta.</p>}
      {payments.data && payments.data.results.length > 0 && <div className="mt-4 overflow-x-auto rounded-xl border border-line"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-bg text-xs uppercase tracking-wide text-muted"><tr><th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Cliente / pago</th><th className="px-4 py-3">Estado</th><th className="px-4 py-3 text-right">Pago</th><th className="px-4 py-3 text-right">Monedas esperadas</th><th className="px-4 py-3 text-right">Monedas acreditadas</th><th className="px-4 py-3">Transacción</th></tr></thead><tbody className="divide-y divide-line">{payments.data.results.map((payment) => <tr key={payment.id} className="align-top"><td className="whitespace-nowrap px-4 py-3 text-xs text-muted">{formatDate(payment.paid_at ?? payment.created_at)}</td><td className="px-4 py-3"><p className="font-semibold">@{payment.username}</p><p className="mt-1 text-xs text-muted">{payment.id}</p></td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${payment.status === 'paid' && payment.credit_matches_expected ? 'bg-emerald-500/10 text-emerald-400' : payment.status === 'failed' || (payment.status === 'paid' && !payment.credit_matches_expected) ? 'bg-red-500/10 text-red-400' : 'bg-amber-500/10 text-amber-300'}`}>{payment.status === 'paid' ? payment.credit_matches_expected ? 'Pagado y acreditado' : 'Revisar acreditación' : payment.status === 'failed' ? 'Fallido' : 'Pendiente'}</span></td><td className="whitespace-nowrap px-4 py-3 text-right">{payment.currency} {(payment.amount_minor / 100).toFixed(2)}</td><td className="px-4 py-3 text-right tabular-nums">{formatCredits(payment.credits_expected)}</td><td className={`px-4 py-3 text-right font-semibold tabular-nums ${payment.credit_matches_expected === false ? 'text-red-400' : ''}`}>{formatCredits(payment.coins_credited)}{payment.credit_matches_expected === false && <p className="text-xs font-normal">No coincide</p>}</td><td className="max-w-40 px-4 py-3 text-xs text-muted">{payment.transaction_id ?? 'Sin acreditar'}</td></tr>)}</tbody></table></div>}
      {payments.data && payments.data.total_pages > 1 && <div className="mt-4 flex items-center justify-between gap-3"><button type="button" disabled={payments.data.page <= 1 || payments.loading} onClick={() => setPaymentPage((page) => Math.max(1, page - 1))} className="rounded-xl border border-line px-4 py-2 text-sm font-semibold disabled:opacity-40">Anterior</button><span className="text-xs text-muted">Página {payments.data.page} de {payments.data.total_pages}</span><button type="button" disabled={payments.data.page >= payments.data.total_pages || payments.loading} onClick={() => setPaymentPage((page) => page + 1)} className="rounded-xl border border-line px-4 py-2 text-sm font-semibold disabled:opacity-40">Siguiente</button></div>}
    </section>
    <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Libro de monedas</p><h2 className="mt-1 font-display text-xl font-bold">Historial de transacciones</h2><p className="mt-1 text-sm text-muted">Origen, destino y cantidad de cada movimiento registrado.</p></div>{ledger.data && <span className="text-xs text-muted">{ledger.data.count.toLocaleString('es-DO')} transacciones</span>}</div>
      {ledger.loading && <Skeleton className="mt-4 h-28" />}
      {ledger.error && <div className="mt-4"><ErrorNote message={ledger.error} /></div>}
      {ledger.data?.results.length === 0 && !ledger.loading && <p className="mt-4 text-sm text-muted">Todavía no hay transacciones.</p>}
      {ledger.data && ledger.data.results.length > 0 && <div className="mt-4 overflow-x-auto rounded-xl border border-line"><table className="w-full min-w-[760px] text-left text-sm"><thead className="bg-bg text-xs uppercase tracking-wide text-muted"><tr><th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Movimiento</th><th className="px-4 py-3">Desde</th><th className="px-4 py-3">Hacia</th><th className="px-4 py-3 text-right">Monto</th></tr></thead><tbody className="divide-y divide-line">{ledger.data.results.map((row) => <tr key={row.id} className="align-top"><td className="whitespace-nowrap px-4 py-3 text-xs text-muted">{formatDate(row.created_at)}</td><td className="px-4 py-3"><p className="font-semibold">{row.description}</p><p className="mt-1 text-xs text-muted">{row.kind_label} · {row.id.slice(0, 8)}</p></td><td className="px-4 py-3 text-xs">{row.from.map((entry, index) => <p key={`${entry.label}-${index}`}>{entry.label}<span className="ml-1 text-muted">−{formatCredits(entry.amount)}</span></p>)}</td><td className="px-4 py-3 text-xs">{row.to.map((entry, index) => <p key={`${entry.label}-${index}`}>{entry.label}<span className="ml-1 text-muted">+{formatCredits(entry.amount)}</span></p>)}</td><td className="whitespace-nowrap px-4 py-3 text-right"><p className="font-semibold tabular-nums">{formatCredits(row.amount)} monedas</p>{row.payment_amount_minor != null && <p className="mt-1 text-xs text-muted">{row.payment_currency ?? 'USD'} {(row.payment_amount_minor / 100).toFixed(2)}</p>}</td></tr>)}</tbody></table></div>}
      {ledger.data && ledger.data.total_pages > 1 && <div className="mt-4 flex items-center justify-between gap-3"><button type="button" disabled={ledger.data.page <= 1 || ledger.loading} onClick={() => setLedgerPage((page) => Math.max(1, page - 1))} className="rounded-xl border border-line px-4 py-2 text-sm font-semibold disabled:opacity-40">Anterior</button><span className="text-xs text-muted">Página {ledger.data.page} de {ledger.data.total_pages}</span><button type="button" disabled={ledger.data.page >= ledger.data.total_pages || ledger.loading} onClick={() => setLedgerPage((page) => page + 1)} className="rounded-xl border border-line px-4 py-2 text-sm font-semibold disabled:opacity-40">Siguiente</button></div>}
    </section>
  </div>
}
