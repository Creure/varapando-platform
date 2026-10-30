import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { EmptyState, ErrorNote, Skeleton } from '../../components/ui/EmptyState'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { PlatformBankDetails, RechargeRequest, Wallet } from '../../services/types'
import { formatCredits, formatDate } from '../../utils/format'
import { CurrencyMark } from '../../components/ui/CurrencyMark'
import { CoinValueInfo } from '../../components/ui/CoinValueInfo'
import { ProtectedReceipt } from '../../components/ui/ProtectedReceipt'

const KIND: Record<string, string> = {
  purchase: 'Recarga de saldo',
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
  const { data, error, loading, reload: reloadWallet } = useAsync(() => api.get<Wallet>('/wallet/'), [user?.id])
  const bank = useAsync(() => isCreator || isAdmin ? Promise.resolve(null) : api.get<PlatformBankDetails | null>('/wallet/bank-details/'), [user?.id, isCreator, isAdmin])
  const recharges = useAsync(() => isCreator || isAdmin ? Promise.resolve([]) : api.get<RechargeRequest[]>('/wallet/recharges/'), [user?.id, isCreator, isAdmin])
  const [rechargeBusy, setRechargeBusy] = useState(false)
  const [rechargeMessage, setRechargeMessage] = useState('')
  const [rechargeError, setRechargeError] = useState('')
  const [creditAmount, setCreditAmount] = useState('10')
  const [cardBusy, setCardBusy] = useState(false)
  const [cardError, setCardError] = useState('')
  const [activeCheckoutId, setActiveCheckoutId] = useState<string | null>(null)
  const [cardMessage, setCardMessage] = useState('')

  useEffect(() => {
    if (!activeCheckoutId) return
    let stopped = false
    let timer: number | undefined
    const checkStatus = async () => {
      try {
        const result = await api.get<{ status: string; credits: number }>(`/payments/card-checkout/${activeCheckoutId}/`)
        if (stopped) return
        if (result.status === 'paid') {
          setCardMessage(`${result.credits.toLocaleString('es-DO')} monedas agregadas a tu monedero.`)
          setActiveCheckoutId(null)
          reloadWallet()
          return
        }
        if (result.status === 'failed') {
          setCardError('No se pudo iniciar este pago. Puedes intentarlo nuevamente.')
          setActiveCheckoutId(null)
          return
        }
      } catch {
        if (stopped) return
      }
      if (!stopped) timer = window.setTimeout(() => void checkStatus(), 3000)
    }
    void checkStatus()
    return () => { stopped = true; if (timer) window.clearTimeout(timer) }
  }, [activeCheckoutId])
  if (!user) return <Navigate to="/login" replace />

  async function submitRecharge(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    setRechargeBusy(true)
    setRechargeError('')
    setRechargeMessage('')
    try {
      await api.post('/wallet/recharges/', new FormData(form))
      form.reset()
      setRechargeMessage('Comprobante enviado. El saldo se agregará cuando administración apruebe la transferencia.')
      recharges.reload()
    } catch (e) { setRechargeError((e as Error).message) }
    finally { setRechargeBusy(false) }
  }

  async function submitCardCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCardBusy(true)
    setCardError('')
    setCardMessage('')
    const checkoutWindow = window.open('about:blank', '_blank')
    if (!checkoutWindow) {
      setCardError('Permite las ventanas emergentes para abrir el checkout seguro.')
      setCardBusy(false)
      return
    }
    try {
      const result = await api.post<{ id: string; checkout_url: string }>('/payments/card-checkout/', {
        credits: Number(creditAmount),
      })
      setActiveCheckoutId(result.id)
      checkoutWindow.location.href = result.checkout_url
    } catch (e) {
      checkoutWindow.close()
      setCardError((e as Error).message)
    } finally { setCardBusy(false) }
  }

  return (
    <div className="mx-auto max-w-5xl p-5 sm:p-8 lg:p-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3"><img src="/brand/varapando-coin.svg" alt="Moneda" className="size-14 shrink-0" /><div><p className="text-sm font-semibold text-accent">{isAdmin ? 'Administración' : 'Tu cuenta'}</p><h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">{isCreator ? 'Ingresos' : isAdmin ? 'Tesorería' : 'Monedero'}</h1><p className="mt-2 text-sm text-muted">{isCreator ? 'Consulta tus ganancias de membresías y contenido.' : isAdmin ? 'Ingresos y créditos emitidos por la plataforma.' : 'Administra tu saldo y revisa cada movimiento.'}</p></div></div>
        {!isCreator && !isAdmin && <Link to="/memberships" className="text-sm font-semibold text-accent hover:underline">Ver mis membresias</Link>}
      </div>

      {!isCreator && !isAdmin && <div className="mt-6"><CoinValueInfo /></div>}

      {data?.card_payments_enabled && !isCreator && !isAdmin && <section className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Pago con tarjeta</p>
        <h2 className="mt-1 font-display text-xl font-bold">Recarga segura con Lustify</h2>
        <p className="mt-2 text-sm text-muted">El pago se completa en el checkout seguro del proveedor. El saldo se acredita cuando se confirma el pago.</p>
        <form onSubmit={(event) => void submitCardCheckout(event)} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="block flex-1 text-sm font-medium">Monedas<input name="credits" type="number" min="1" max={Math.floor(700 / Number(data.credit_price_usd))} step="1" required value={creditAmount} onChange={(event) => setCreditAmount(event.target.value)} className="mt-1.5 w-full rounded-xl border border-line bg-bg px-3 py-3" /><span className="mt-1 block text-xs text-muted">Precio estimado: USD {(Math.round(Number(creditAmount || 0) * Number(data.credit_price_usd) * 100) / 100).toFixed(2)}</span></label>
          <Button type="submit" busy={cardBusy}>Continuar al pago</Button>
        </form>
        {activeCheckoutId && <p role="status" className="mt-3 text-sm text-muted">Esperando confirmación del pago… esta pantalla se actualizará automáticamente.</p>}
        {cardMessage && <p role="status" className="mt-3 text-sm text-emerald-400">{cardMessage}</p>}
        {cardError && <div className="mt-3"><ErrorNote message={cardError} /></div>}
      </section>}

      {!isCreator && !isAdmin && <section className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Transferencia bancaria</p>
        <h2 className="mt-1 font-display text-xl font-bold">Datos para recargar</h2>
        {bank.loading ? <p className="mt-3 text-sm text-muted">Cargando datos bancarios…</p> : bank.error ? <ErrorNote message={bank.error} /> : bank.data ? <dl className="mt-4 grid gap-3 sm:grid-cols-2">{[
          ['Banco', bank.data.bank_name], ['Titular', bank.data.holder_name], ['Tipo de cuenta', bank.data.account_type || '—'], ['Número de cuenta', bank.data.account_number],
        ].map(([label, value]) => <div key={label} className="rounded-xl border border-line bg-bg/50 p-3"><dt className="text-xs text-muted">{label}</dt><dd className="mt-1 break-all font-semibold">{value}</dd></div>)}{bank.data.instructions && <dd className="text-sm text-muted sm:col-span-2">{bank.data.instructions}</dd>}</dl> : <p className="mt-3 text-sm text-muted">Administración todavía no ha configurado los datos bancarios.</p>}
      </section>}

      {loading && <Skeleton className="mt-7 h-40 rounded-2xl" />}
      {error && <div className="mt-6"><ErrorNote message={error} /></div>}
      {data && (
        <>
          <section className="mt-7 grid gap-5 lg:grid-cols-[1fr_1.25fr]">
            <div className="relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-accent/20 via-surface to-surface p-6 sm:p-8">
              <div className="absolute -right-10 -top-10 size-40 rounded-full border border-white/10" />
              <div className="absolute -right-2 -top-2 size-24 rounded-full border border-white/10" />
              <p className="text-sm text-muted">{isCreator ? 'Saldo de tus ganancias' : isAdmin ? 'Ingresos de la plataforma' : 'Saldo disponible'}</p>
              <p className="mt-3 inline-flex items-center gap-2 font-display text-4xl font-bold tracking-tight sm:text-5xl"><CurrencyMark className="size-10" />{formatCredits(data.balance)}</p>
              {isAdmin ? <p className="mt-3 text-xs text-muted">Comisiones acumuladas por ventas de membresías, contenido y propinas.</p> : <p className="mt-3 text-xs text-muted">Usa tu saldo para membresías y propinas.</p>}
              {!isAdmin && <Link to="/" className="mt-6 inline-flex text-sm font-semibold text-accent hover:underline">Descubrir creadoras <span className="ml-2" aria-hidden="true">→</span></Link>}
            </div>

            {isCreator && <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6"><p className="font-semibold">Ingresos por actividad</p><p className="mt-1 text-xs text-muted">Total neto acreditado por tipo de venta.</p><div className="mt-4 space-y-3">{[['subscription', 'Membresías'], ['video_purchase', 'Videos'], ['photo_purchase', 'Fotos'], ['album_purchase', 'Álbumes'], ['tip', 'Propinas']].map(([kind, label]) => <div key={kind} className="flex items-center justify-between gap-3 border-b border-line pb-2 text-sm"><span className="text-muted">{label}</span><strong>{formatCredits(data.creator_earnings?.by_kind[kind] ?? 0)}</strong></div>)}</div></div>}

            {!isCreator && !isAdmin && <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
              <div><p className="text-sm font-semibold">Enviar comprobante de transferencia</p><p className="mt-1 text-xs text-muted">El saldo se agregará después de que administración revise la captura.</p></div>
              <form onSubmit={(event) => void submitRecharge(event)} className="mt-4 space-y-3">
                <label className="block text-sm font-medium">Monedas solicitadas<input name="credits" type="number" min="1" max="1000000000" required className="mt-1.5 w-full rounded-xl border border-line bg-bg px-3 py-3" /></label>
                <label className="block text-sm font-medium">Captura de la transferencia<input name="receipt" type="file" accept="image/jpeg,image/png,image/webp" required className="mt-1.5 block w-full rounded-xl border border-line bg-bg px-3 py-2.5 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-accent file:px-3 file:py-2 file:font-semibold file:text-on-accent" /><span className="mt-1 block text-xs text-muted">JPG, PNG o WebP; máximo 5 MB.</span></label>
                <label className="block text-sm font-medium">Referencia de transferencia (opcional)<input name="transfer_reference" maxLength={100} className="mt-1.5 w-full rounded-xl border border-line bg-bg px-3 py-3" /></label>
                <label className="block text-sm font-medium">Nota (opcional)<textarea name="note" maxLength={300} rows={2} className="mt-1.5 w-full rounded-xl border border-line bg-bg px-3 py-3" /></label>
                {!bank.loading && !bank.data && <p className="text-xs text-amber-300">Confirma con administración los datos bancarios antes de transferir. Puedes enviar la captura aunque los datos todavía no aparezcan aquí.</p>}
                <Button type="submit" busy={rechargeBusy}>Enviar comprobante</Button>
              </form>
              {rechargeMessage && <p role="status" className="mt-3 text-sm text-emerald-400">{rechargeMessage}</p>}
              {rechargeError && <div className="mt-3"><ErrorNote message={rechargeError} /></div>}
            </div>}
          </section>

          {!isCreator && !isAdmin && <section className="mt-10">
            <div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Solicitudes</p><h2 className="mt-1 font-display text-2xl font-bold">Historial de recargas</h2></div>
            {recharges.loading && <Skeleton className="mt-4 h-24" />}
            {recharges.error && <div className="mt-4"><ErrorNote message={recharges.error} /></div>}
            {recharges.data?.length === 0 && <p className="mt-4 text-sm text-muted">Todavía no has enviado comprobantes.</p>}
            {recharges.data && recharges.data.length > 0 && <div className="mt-4 space-y-3">{recharges.data.map((item) => <article key={item.id} className="rounded-2xl border border-line bg-surface p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold">{item.credits.toLocaleString('es-DO')} monedas solicitadas</p><p className="mt-1 text-xs text-muted">{formatDate(item.created_at)}</p></div><span className="rounded-full border border-line px-3 py-1 text-xs">{item.status === 'pending' ? 'En revisión' : item.status === 'approved' ? 'Aprobada' : 'Rechazada'}</span></div><div className="mt-3"><ProtectedReceipt src={item.receipt_url} /></div>{item.review_note && <p className="mt-2 text-sm text-muted">Nota: {item.review_note}</p>}</article>)}</div>}
          </section>}

          <section className="mt-10">
            <div className="flex items-end justify-between"><div><p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Actividad</p><h2 className="mt-1 font-display text-2xl font-bold">Movimientos</h2></div><span className="text-xs text-muted">Ultimos 30</span></div>
            {data.entries.length === 0 ? (
              <div className="mt-4"><EmptyState title="Todavia no hay movimientos">Tus recargas, membresias y propinas apareceran aqui.</EmptyState></div>
            ) : (
              <ul className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface px-4 sm:px-6">
                {data.entries.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-4 py-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${entry.amount > 0 ? 'bg-accent/10 text-accent' : 'bg-bg text-muted'}`} aria-hidden="true">{entry.amount > 0 ? '+' : '−'}</span>
                      <div className="min-w-0"><p className="truncate text-sm font-medium">{KIND[entry.kind] ?? entry.kind}{entry.metadata.creator && <span className="text-muted"> · @{entry.metadata.creator}</span>}</p>{entry.metadata.reason && <p className="text-xs text-muted">Motivo: {entry.metadata.reason}{entry.metadata.actor_username ? ` · por ${entry.metadata.actor_username}` : ''}</p>}<p className="mt-1 text-xs text-muted">{formatDate(entry.created_at)}</p></div>
                    </div>
                    <p className={`inline-flex shrink-0 items-center gap-1 text-sm font-semibold tabular-nums ${entry.amount > 0 ? 'text-accent' : ''}`}><CurrencyMark className="size-4" />{entry.amount > 0 ? '+' : ''}{formatCredits(entry.amount)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}
