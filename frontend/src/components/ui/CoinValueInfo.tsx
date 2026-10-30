import { COIN_VALUE_DOP } from '../../config'
import { useAuth } from '../../context/AuthContext'
import { CurrencyMark } from './CurrencyMark'

export function CoinValueInfo({ creatorOnly = false }: { creatorOnly?: boolean }) {
  const { user } = useAuth()
  const creatorRate = creatorOnly || user?.role === 'creator'
  const rate = creatorRate ? COIN_VALUE_DOP.creatorPayout : COIN_VALUE_DOP.purchase

  return (
    <section className="rounded-2xl border border-line bg-surface/70 p-5 sm:p-6" aria-labelledby="coin-value-title">
      <div className="flex items-center gap-3">
        <CurrencyMark className="size-8" />
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">{creatorRate ? 'Conversión para creadores' : 'Precio para fans'}</p>
          <h2 id="coin-value-title" className="mt-1 font-display text-xl font-bold">Valor de la moneda</h2>
        </div>
      </div>
      <div className="mt-4 rounded-xl border border-line bg-bg/60 p-4">
        <p className="text-xs text-muted">{creatorRate ? 'Valor por moneda ganada' : 'Precio por moneda'}</p>
        <p className="mt-2 inline-flex items-center gap-2 font-display text-2xl font-bold"><CurrencyMark className="size-6" />1 <span className="text-sm font-medium text-muted">=</span> RD${rate.toFixed(2)}</p>
        <p className="mt-1 text-xs text-muted">{creatorRate ? `Por cada moneda ganada, recibes el equivalente informativo de RD$${rate.toFixed(2)}.` : `Cada moneda cuesta el equivalente informativo de RD$${rate.toFixed(2)}.`}</p>
      </div>
      <p className="mt-3 text-xs leading-5 text-muted">{creatorRate ? 'Valor informativo. Los retiros se coordinan con administracion.' : 'El precio final de la compra se confirma en el checkout de Lustify.'}</p>
    </section>
  )
}
