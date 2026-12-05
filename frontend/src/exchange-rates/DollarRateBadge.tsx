import { Money } from '../components/Money'
import { formatIsoDate } from '../lib/format'
import { useLatestRate } from './useLatestRate'

/** Versión para el menú lateral (PC). */
export function DollarRateBadge() {
  const state = useLatestRate()
  if (state.status !== 'ready') return null

  return (
    <div className="border-line bg-canvas/40 rounded-xl border px-4 py-3">
      <p className="text-fg-muted text-[11px] font-medium tracking-[0.15em] uppercase">
        Dólar oficial · BCRA
      </p>
      <p className="text-accent mt-1 text-lg font-semibold">
        <Money amount={state.rate.rate} currency="ARS" />
      </p>
      <p className="text-fg-muted text-[11px]">
        Cotización del {formatIsoDate(state.rate.rate_date)}
      </p>
    </div>
  )
}

/** Píldora para la cabecera del celular: siempre a la vista sin ocupar lugar. */
export function DollarRatePill() {
  const state = useLatestRate()
  if (state.status !== 'ready') return null

  return (
    <p
      className="border-line bg-canvas text-accent shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold"
      title={`Dólar oficial BCRA, cotización del ${formatIsoDate(state.rate.rate_date)}`}
    >
      <span className="text-fg-muted mr-1 font-medium">Dólar</span>
      <Money amount={state.rate.rate} currency="ARS" />
    </p>
  )
}
