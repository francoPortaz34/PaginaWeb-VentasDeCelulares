import { Money } from '../components/Money'
import { formatIsoDate, formatMoney } from '../lib/format'
import { useLatestRate } from './useLatestRate'

/** Versión para el menú lateral (PC): el blue destacado y el oficial como referencia. */
export function DollarRateBadge() {
  const state = useLatestRate()
  if (state.status !== 'ready') return null
  const { blue, official } = state.rates

  return (
    <div className="border-line bg-canvas/40 rounded-xl border px-4 py-3">
      <p className="text-fg-muted text-[11px] font-medium tracking-[0.15em] uppercase">
        Dólar blue · venta
      </p>
      <p className="text-accent mt-1 text-lg font-semibold">
        <Money amount={blue.rate} currency="ARS" />
      </p>
      <p className="text-fg-muted text-[11px]">Cotización del {formatIsoDate(blue.rate_date)}</p>
      {official && (
        <p className="border-line text-fg-muted mt-2 flex justify-between gap-2 border-t pt-2 text-[11px]">
          <span>Oficial BCRA</span>
          <Money amount={official.rate} currency="ARS" />
        </p>
      )}
    </div>
  )
}

/** Píldora para la cabecera del celular: siempre a la vista sin ocupar lugar. */
export function DollarRatePill() {
  const state = useLatestRate()
  if (state.status !== 'ready') return null
  const { blue, official } = state.rates
  const title = [
    `Dólar blue (venta) del ${formatIsoDate(blue.rate_date)}`,
    official && `Oficial BCRA: ${formatMoney(official.rate, 'ARS')}`,
  ]
    .filter(Boolean)
    .join(' · ')

  return (
    <p
      className="border-line bg-canvas text-accent shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold"
      title={title}
    >
      <span className="text-fg-muted mr-1 font-medium">Blue</span>
      <Money amount={blue.rate} currency="ARS" />
    </p>
  )
}
