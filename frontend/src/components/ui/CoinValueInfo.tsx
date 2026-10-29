import { COIN_VALUE_DOP } from '../../config'
import { CurrencyMark } from './CurrencyMark'

export function CoinValueInfo({ creatorOnly = false }: { creatorOnly?: boolean }) {
  return (
    <section className="rounded-2xl border border-line bg-surface/70 p-5 sm:p-6" aria-labelledby="coin-value-title">
      <div className="flex items-center gap-3">
        <CurrencyMark className="size-8" />
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">Referencia en pesos dominicanos</p>
          <h2 id="coin-value-title" className="mt-1 font-display text-xl font-bold">Valor de cambio</h2>
        </div>
      </div>
      <div className={`mt-4 grid gap-3 ${creatorOnly ? '' : 'sm:grid-cols-2'}`}>
        {!creatorOnly && <div className="rounded-xl border border-line bg-bg/60 p-4">
          <p className="text-xs text-muted">Compra para fans</p>
          <p className="mt-2 inline-flex items-center gap-2 font-display text-2xl font-bold"><CurrencyMark className="size-6" />1 <span className="text-sm font-medium text-muted">=</span> RD${COIN_VALUE_DOP.purchase}</p>
          <p className="mt-1 text-xs text-muted">Una moneda cuesta RD${COIN_VALUE_DOP.purchase}.</p>
        </div>}
        <div className="rounded-xl border border-line bg-bg/60 p-4">
          <p className="text-xs text-muted">Conversión para creadores</p>
          <p className="mt-2 inline-flex items-center gap-2 font-display text-2xl font-bold"><CurrencyMark className="size-6" />1 <span className="text-sm font-medium text-muted">=</span> RD${COIN_VALUE_DOP.creatorPayout}</p>
          <p className="mt-1 text-xs text-muted">Por cada moneda ganada.</p>
        </div>
      </div>
      <p className="mt-3 text-xs leading-5 text-muted">Valores informativos. Las recargas y los retiros en pesos todavía no se procesan desde la plataforma.</p>
    </section>
  )
}
