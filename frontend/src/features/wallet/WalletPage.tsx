import { useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { EmptyState, ErrorNote, Skeleton } from '../../components/ui/EmptyState'
import { useAuth } from '../../context/AuthContext'
import { useAsync } from '../../hooks/useAsync'
import { api } from '../../services/api'
import type { Wallet } from '../../services/types'
import { formatCredits, formatDate } from '../../utils/format'
import { CURRENCY_NAME } from '../../config'
import { CurrencyMark } from '../../components/ui/CurrencyMark'

const KIND: Record<string, string> = {
  purchase: `Recarga de ${CURRENCY_NAME}`,
  subscription: 'Membresía',
  video_purchase: 'Compra de video',
  album_purchase: 'Compra de álbum',
  tip: 'Propina',
  payout: 'Retiro',
  adjustment: 'Ajuste',
}
const PACKS = [500, 1000, 2500]

export function WalletPage() {
  const { user } = useAuth()
  const { data, error, loading, reload } = useAsync(() => api.get<Wallet>('/wallet/'), [user?.id])
  const [selected, setSelected] = useState(PACKS[1])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [topupError, setTopupError] = useState('')
  if (!user) return <Navigate to="/login" replace />

  async function recharge() {
    setBusy(true)
    setMessage('')
    setTopupError('')
    try {
      await api.post('/wallet/dev-topup/', { amount: selected })
      setMessage(`${formatCredits(selected)} se agregaron a tu saldo.`)
      reload()
    } catch (e) { setTopupError((e as Error).message) }
    finally { setBusy(false) }
  }

  return (
    <div className="mx-auto max-w-5xl p-5 sm:p-8 lg:p-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3"><img src="/brand/varapando-coin.svg" alt="" className="size-14 shrink-0" /><div><p className="text-sm font-semibold text-accent">Tu cuenta</p><h1 className="mt-1 font-display text-3xl font-bold sm:text-4xl">Monedero {CURRENCY_NAME}</h1><p className="mt-2 text-sm text-muted">Administra tu saldo y revisa cada movimiento.</p></div></div>
        <Link to="/memberships" className="text-sm font-semibold text-accent hover:underline">Ver mis membresias</Link>
      </div>

      {loading && <Skeleton className="mt-7 h-40 rounded-2xl" />}
      {error && <div className="mt-6"><ErrorNote message={error} /></div>}
      {data && (
        <>
          <section className="mt-7 grid gap-5 lg:grid-cols-[1fr_1.25fr]">
            <div className="relative overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-accent/20 via-surface to-surface p-6 sm:p-8">
              <div className="absolute -right-10 -top-10 size-40 rounded-full border border-white/10" />
              <div className="absolute -right-2 -top-2 size-24 rounded-full border border-white/10" />
              <p className="text-sm text-muted">Saldo disponible</p>
              <p className="mt-3 inline-flex items-center gap-2 font-display text-4xl font-bold tracking-tight sm:text-5xl"><CurrencyMark className="size-10" />{formatCredits(data.balance)}</p>
              <p className="mt-3 text-xs text-muted">{CURRENCY_NAME} para membresías y propinas.</p>
              <Link to="/" className="mt-6 inline-flex text-sm font-semibold text-accent hover:underline">Descubrir creadoras <span className="ml-2" aria-hidden="true">→</span></Link>
            </div>

            <div className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div><p className="text-sm font-semibold">Recargar saldo</p><p className="mt-1 text-xs text-muted">Elige un paquete de {CURRENCY_NAME}.</p></div>
                <span className="rounded-full border border-line px-2.5 py-1 text-[11px] text-muted">{import.meta.env.DEV ? 'Modo de prueba' : 'Pagos proximamente'}</span>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-2">
                {PACKS.map((amount) => (
                  <button key={amount} onClick={() => setSelected(amount)} aria-pressed={selected === amount} className={`rounded-xl border px-2 py-3 text-center transition ${selected === amount ? 'border-accent bg-accent/10 text-ink' : 'border-line bg-bg/50 text-muted hover:text-ink'}`}>
                    <span className="flex items-center justify-center gap-1 font-display text-lg font-bold"><CurrencyMark className="size-5" />{amount.toLocaleString('es-DO')}</span><span className="text-[11px]">{CURRENCY_NAME}</span>
                  </button>
                ))}
              </div>
              {import.meta.env.DEV ? <Button className="mt-4 w-full" busy={busy} onClick={recharge}>Agregar {selected.toLocaleString('es-DO')} {CURRENCY_NAME} de prueba</Button> : <p className="mt-4 rounded-xl bg-bg/60 p-3 text-xs leading-5 text-muted">La recarga con pago real estara disponible cuando se conecte el procesador de pagos.</p>}
              {message && <p role="status" className="mt-3 text-sm text-emerald-400">{message}</p>}
              {topupError && <div className="mt-3"><ErrorNote message={topupError} /></div>}
            </div>
          </section>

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
                      <div className="min-w-0"><p className="truncate text-sm font-medium">{KIND[entry.kind] ?? entry.kind}{entry.metadata.creator && <span className="text-muted"> · @{entry.metadata.creator}</span>}</p><p className="mt-1 text-xs text-muted">{formatDate(entry.created_at)}</p></div>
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
