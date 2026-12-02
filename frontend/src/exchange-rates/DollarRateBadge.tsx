import { formatArs, formatIsoDate } from '../lib/format'
import { useLatestRate } from './useLatestRate'

/** Versión compacta para el menú lateral. */
export function DollarRateBadge() {
  const state = useLatestRate()
  if (state.status !== 'ready') return null

  return (
    <div className="border-line bg-canvas/40 rounded-xl border px-4 py-3">
      <p className="text-fg-muted text-[11px] font-medium tracking-[0.15em] uppercase">
        Dólar oficial · BCRA
      </p>
      <p className="text-accent mt-1 text-lg font-semibold tabular-nums">
        {formatArs(Number(state.rate.rate))}
      </p>
      <p className="text-fg-muted text-[11px]">{formatIsoDate(state.rate.rate_date)}</p>
    </div>
  )
}
