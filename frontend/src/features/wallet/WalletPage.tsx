import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { EmptyState, ErrorNote, Skeleton } from '../../components/ui/EmptyState'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { Wallet } from '../../services/types'
import { formatCredits, formatDate } from '../../utils/format'
import { CurrencyMark } from '../../components/ui/CurrencyMark'

const KIND: Record<string, string> = {
  purchase: 'Compra de monedas',
  subscription: 'Membresía',
  video_purchase: 'Compra de video',
  photo_purchase: 'Compra de foto',
  album_purchase: 'Compra de álbum',
  tip: 'Propina',
  payout: 'Retiro',
  adjustment: 'Ajuste',
}
export function WalletPage() {
  const { user } = useAuth()
  const isCreator = user?.role === 'creator'
  const isAdmin = user?.role === 'admin'
  const [historyPage, setHistoryPage] = useState(1)
  const { data, error, loading, reload: reloadWallet } = useAsync(() => api.get<Wallet>(`/wallet/?page=${historyPage}`), [user?.id, historyPage])
  const [creditAmount, setCreditAmount] = useState('10')
  const [cardBusy, setCardBusy] = useState(false)
  const [cardError, setCardError] = useState('')
  const [activeCheckoutId, setActiveCheckoutId] = useState<string | null>(null)
  const [checkoutUrl, setCheckoutUrl] = useState('')
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [cardMessage, setCardMessage] = useState('')
  const quickAmounts = [10, 25, 50, 100]

  useEffect(() => {
    if (!activeCheckoutId) return
    let stopped = false
    let timer: number | undefined
    let checking = false
    const checkStatus = async () => {
      if (stopped || checking) return
      checking = true
      try {
        const result = await api.get<{ status: string; credits: number }>(`/payments/card-checkout/${activeCheckoutId}/`)
        if (stopped) return
        if (result.status === 'paid') {
          setCardMessage(`${result.credits.toLocaleString('es-DO')} monedas agregadas a tu monedero.`)
          setActiveCheckoutId(null)
          setCheckoutOpen(false)
          setCheckoutUrl('')
          setHistoryPage(1)
          reloadWallet()
          return
        }
        if (result.status === 'failed') {
          setCardError('No se pudo iniciar este pago. Puedes intentarlo nuevamente.')
          setActiveCheckoutId(null)
          setCheckoutOpen(false)
          setCheckoutUrl('')
          return
        }
      } catch {
        if (stopped) return
      } finally {
        checking = false
      }
      if (!stopped) timer = window.setTimeout(() => void checkStatus(), 3000)
    }
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void checkStatus()
    }
    window.addEventListener('focus', refreshWhenVisible)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    void checkStatus()
    return () => {
      stopped = true
      if (timer) window.clearTimeout(timer)
      window.removeEventListener('focus', refreshWhenVisible)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [activeCheckoutId])
  if (!user) return <Navigate to="/login" replace />

  async function submitCardCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCardBusy(true)
    setCardError('')
    setCardMessage('')
    try {
      const result = await api.post<{ id: string; checkout_url: string }>('/payments/card-checkout/', {
        credits: Number(creditAmount),
      })
      setActiveCheckoutId(result.id)
      setCheckoutUrl(result.checkout_url)
      setCheckoutOpen(true)
      reloadWallet()
    } catch (e) {
      setCardError((e as Error).message)
    } finally { setCardBusy(false) }
  }

  return (
    <div className="mx-auto max-w-5xl p-5 sm:p-8 lg:p-10">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3"><img src="/brand/varapando-coin.svg" alt="Moneda" className="size-14 shrink-0" /><div><p className="text-sm font-semibold text-accent">{isAdmin ? 'Administración' : 'Tu cuenta'}</p><h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">{isCreator ? 'Ingresos' : isAdmin ? 'Tesorería' : 'Monedero'}</h1><p className="mt-2 text-sm text-muted">{isCreator ? 'Consulta tus ganancias de membresías y contenido.' : isAdmin ? 'Ingresos y créditos emitidos por la plataforma.' : 'Administra tu saldo y revisa cada movimiento.'}</p></div></div>
        <div className="flex flex-wrap items-center justify-between gap-3 sm:ml-auto sm:gap-4">
          {!isCreator && !isAdmin && <Link to="/memberships" className="text-sm font-semibold text-accent hover:underline">Ver mis membresias</Link>}
          {data && <div className="flex min-w-48 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3"><div className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent/10"><CurrencyMark className="size-6" /></div><div className="min-w-0"><p className="text-xs text-muted">{isCreator ? 'Ingresos disponibles' : isAdmin ? 'Ingresos plataforma' : 'Saldo disponible'}</p><p className="truncate font-display text-2xl font-bold tabular-nums">{formatCredits(data.balance)}</p></div></div>}
        </div>
      </div>

      {data?.card_payments_enabled && !isCreator && !isAdmin && <section className="mt-7 overflow-hidden rounded-3xl border border-line bg-surface">
        <div className="border-b border-line px-5 py-5 sm:px-7"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Recarga de saldo</p><h2 className="mt-1 font-display text-2xl font-bold">Elige cuántas monedas necesitas</h2><p className="mt-2 text-sm text-muted">El pago se completa en el checkout seguro. Acreditamos las monedas al confirmar el pago.</p></div><span className="inline-flex items-center gap-2 rounded-full border border-line bg-bg px-3 py-1.5 text-xs font-medium text-muted"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="size-4"><path d="M7 10V7a5 5 0 0 1 10 0v3m-11 0h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>Pago seguro</span></div></div>
        <form onSubmit={(event) => void submitCardCheckout(event)} className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[1.25fr_.75fr]">
          <div>
            <p className="text-sm font-semibold">Selecciona una recarga</p>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{quickAmounts.map((amount) => <button key={amount} type="button" aria-pressed={Number(creditAmount) === amount} onClick={() => setCreditAmount(String(amount))} className={`rounded-2xl border px-3 py-4 text-left transition ${Number(creditAmount) === amount ? 'border-accent bg-accent/10 ring-1 ring-accent/40' : 'border-line bg-bg hover:border-accent/50'}`}><span className="block font-display text-xl font-bold tabular-nums">{amount}</span><span className="mt-1 block text-xs text-muted">monedas</span></button>)}</div>
            <label className="mt-5 block text-sm font-medium">O escribe otra cantidad<input name="credits" type="number" min="1" max={Math.floor(700 / Number(data.credit_price_usd))} step="1" required value={creditAmount} onChange={(event) => setCreditAmount(event.target.value)} className="mt-1.5 w-full rounded-xl border border-line bg-bg px-3 py-3 outline-none focus:border-accent focus:ring-2 focus:ring-accent/20" /><span className="mt-1 block text-xs text-muted">Mínimo 1 moneda · Máximo {Math.floor(700 / Number(data.credit_price_usd)).toLocaleString('es-DO')} por compra</span></label>
          </div>
          <aside className="flex flex-col rounded-2xl border border-line bg-bg p-4 sm:p-5">
            <p className="text-sm font-semibold">Resumen de recarga</p>
            <div className="mt-4 flex items-center justify-between gap-3 border-b border-line pb-3 text-sm"><span className="text-muted">Monedas</span><span className="inline-flex items-center gap-1.5 font-semibold tabular-nums"><CurrencyMark className="size-5" />{Number(creditAmount || 0).toLocaleString('es-DO')}</span></div>
            <div className="flex items-center justify-between gap-3 py-4"><span className="text-sm text-muted">Total estimado</span><span className="text-right"><span className="block text-xs text-muted">USD</span><strong className="font-display text-2xl tabular-nums">{(Math.round(Number(creditAmount || 0) * Number(data.credit_price_usd) * 100) / 100).toFixed(2)}</strong></span></div>
            <Button type="submit" busy={cardBusy} disabled={!!activeCheckoutId} className="mt-auto w-full">Continuar al pago</Button>
            <p className="mt-3 text-center text-xs leading-5 text-muted">El total final se confirma en el checkout de Lustify.</p>
          </aside>
        </form>
        {activeCheckoutId && <div role="status" className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-4 text-sm text-muted sm:px-7"><span>Esperando confirmación del pago. El saldo se actualizará automáticamente.</span>{checkoutUrl && !checkoutOpen && <button type="button" onClick={() => setCheckoutOpen(true)} className="font-semibold text-accent hover:underline">Volver al checkout</button>}</div>}
        {cardMessage && <p role="status" className="mt-3 text-sm text-emerald-400">{cardMessage}</p>}
        {cardError && <div className="border-t border-line px-5 py-4 sm:px-7"><ErrorNote message={cardError} /></div>}
      </section>}

      {checkoutOpen && checkoutUrl && <div className="fixed inset-0 z-[120] grid place-items-center bg-black/75 p-3 backdrop-blur-sm sm:p-6">
        <section role="dialog" aria-modal="true" aria-labelledby="wallet-checkout-title" className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-2xl">
          <header className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-6"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Pago seguro</p><h2 id="wallet-checkout-title" className="mt-1 font-display text-xl font-bold">Completa tu recarga</h2></div><button type="button" onClick={() => setCheckoutOpen(false)} aria-label="Cerrar checkout" className="grid size-10 shrink-0 place-items-center rounded-full border border-line text-xl text-muted hover:bg-bg hover:text-ink">×</button></header>
          <iframe src={checkoutUrl} title="Checkout seguro de Lustify" className="min-h-[62vh] w-full flex-1 bg-white sm:min-h-[68vh]" allow="payment *; clipboard-write" referrerPolicy="strict-origin-when-cross-origin" />
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-xs text-muted sm:px-6"><span>Al confirmarse el pago, este checkout se cerrará y tu saldo se actualizará aquí.</span><a href={checkoutUrl} target="_blank" rel="noreferrer" className="font-semibold text-accent hover:underline">Abrir aparte si no carga</a></footer>
        </section>
      </div>}

      {loading && <Skeleton className="mt-7 h-40 rounded-2xl" />}
      {error && <div className="mt-6"><ErrorNote message={error} /></div>}
      {data && (
        <>
          <section className="mt-7 grid gap-5 lg:grid-cols-2">
            {isCreator && <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6"><p className="font-semibold">Ingresos por actividad</p><p className="mt-1 text-xs text-muted">Total neto acreditado por tipo de venta.</p><div className="mt-4 space-y-3">{[['subscription', 'Membresías'], ['video_purchase', 'Videos'], ['photo_purchase', 'Fotos'], ['album_purchase', 'Álbumes'], ['tip', 'Propinas']].map(([kind, label]) => <div key={kind} className="flex items-center justify-between gap-3 border-b border-line pb-2 text-sm"><span className="text-muted">{label}</span><strong>{formatCredits(data.creator_earnings?.by_kind[kind] ?? 0)}</strong></div>)}</div></div>}

          </section>

          {!isCreator && !isAdmin && data.payment_checkouts && data.payment_checkouts.length > 0 && <section className="mt-8">
            <div className="flex items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Seguimiento de pagos</p><h2 className="mt-1 font-display text-2xl font-bold">Recargas con tarjeta</h2><p className="mt-1 text-sm text-muted">Cada pago muestra el estado y las monedas acreditadas.</p></div><span className="text-xs text-muted">Últimas {data.payment_checkouts.length}</span></div>
            <ul className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface px-4 sm:px-6">
              {data.payment_checkouts.map((payment) => <li key={payment.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                <div className="min-w-0"><p className="text-sm font-semibold">Recarga de {payment.credits.toLocaleString('es-DO')} monedas</p><p className="mt-1 text-xs text-muted">Pago {payment.currency} {(payment.amount_minor / 100).toFixed(2)} · {formatDate(payment.paid_at ?? payment.created_at)}</p><p className="mt-1 truncate text-xs text-muted">Checkout: {payment.id}</p>{payment.transaction_id && <p className="truncate text-xs text-muted">Abono al monedero: {payment.transaction_id}</p>}</div>
                <div className="flex items-center gap-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${payment.status === 'paid' ? 'bg-emerald-500/10 text-emerald-400' : payment.status === 'failed' ? 'bg-red-500/10 text-red-400' : 'bg-amber-500/10 text-amber-300'}`}>{payment.status === 'paid' ? 'Pagado' : payment.status === 'failed' ? 'Fallido' : 'Pendiente'}</span><span className="text-right text-sm font-semibold tabular-nums">{payment.coins_credited ? `+${formatCredits(payment.credits)}` : '0'} <span className="text-xs font-normal text-muted">acreditadas</span></span></div>
              </li>)}
            </ul>
          </section>}

          <section id="wallet-activity" className="mt-10">
            <div className="flex items-end justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Actividad</p><h2 className="mt-1 font-display text-2xl font-bold">Movimientos</h2></div><span className="text-xs text-muted">{data.entries_count.toLocaleString('es-DO')} en total</span></div>
            {data.entries.length === 0 ? (
              <div className="mt-4"><EmptyState title="Todavia no hay movimientos">Tus compras, membresias y propinas apareceran aqui.</EmptyState></div>
            ) : (
              <ul className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface px-4 sm:px-6">
                {data.entries.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-4 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${entry.amount > 0 ? 'bg-accent/10 text-accent' : 'bg-bg text-muted'}`} aria-hidden="true">{entry.amount > 0 ? '+' : '−'}</span>
                      <div className="min-w-0"><p className="truncate text-sm font-medium">{KIND[entry.kind] ?? entry.kind}{entry.metadata.creator && <span className="text-muted"> · @{entry.metadata.creator}</span>}{entry.metadata.video_title && <span className="text-muted"> · {entry.metadata.video_title}</span>}{entry.metadata.photo_title && <span className="text-muted"> · {entry.metadata.photo_title}</span>}{entry.metadata.album_title && <span className="text-muted"> · {entry.metadata.album_title}</span>}</p><p className="mt-1 truncate text-xs text-muted">{entry.source} → {entry.destination}</p>{entry.metadata.amount_minor != null && <p className="text-xs text-muted">Pago: {entry.metadata.currency ?? 'USD'} {(entry.metadata.amount_minor / 100).toFixed(2)}</p>}{entry.metadata.reason && <p className="text-xs text-muted">Motivo: {entry.metadata.reason}{entry.metadata.actor_username ? ` · por ${entry.metadata.actor_username}` : ''}</p>}<p className="mt-1 text-xs text-muted">{formatDate(entry.created_at)}</p></div>
                    </div>
                    <p className={`inline-flex shrink-0 items-center gap-1 text-sm font-semibold tabular-nums ${entry.amount > 0 ? 'text-accent' : ''}`}><CurrencyMark className="size-4" />{entry.amount > 0 ? '+' : ''}{formatCredits(entry.amount)}</p>
                  </li>
                ))}
              </ul>
            )}
            {data.entries_total_pages > 1 && <div className="mt-4 flex items-center justify-between gap-3"><button type="button" disabled={data.entries_page <= 1 || loading} onClick={() => setHistoryPage((page) => Math.max(1, page - 1))} className="rounded-xl border border-line px-4 py-2 text-sm font-semibold disabled:opacity-40">Anterior</button><span className="text-xs text-muted">Página {data.entries_page} de {data.entries_total_pages}</span><button type="button" disabled={data.entries_page >= data.entries_total_pages || loading} onClick={() => setHistoryPage((page) => page + 1)} className="rounded-xl border border-line px-4 py-2 text-sm font-semibold disabled:opacity-40">Siguiente</button></div>}
          </section>
        </>
      )}
    </div>
  )
}
