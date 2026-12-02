import { Landmark } from 'lucide-react'
import { Card } from '../components/Card'
import { formatArs, formatIsoDate } from '../lib/format'
import { useLatestRate } from './useLatestRate'

export function DollarRateCard() {
  const state = useLatestRate()

  return (
    <Card className="from-surface to-surface-raised bg-linear-to-br">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-fg-muted text-sm font-medium">Dólar oficial</p>
          <p className="text-fg-muted/70 mt-0.5 text-xs">Banco Central de la República Argentina</p>
        </div>
        <Landmark className="text-accent size-5" aria-hidden />
      </div>

      {state.status === 'ready' && (
        <>
          <p className="text-accent mt-4 text-4xl font-semibold tracking-tight tabular-nums">
            {formatArs(Number(state.rate.rate))}
          </p>
          <p className="text-fg-muted mt-2 text-xs">
            Cotización del {formatIsoDate(state.rate.rate_date)}
          </p>
        </>
      )}
      {state.status === 'loading' && (
        <div className="bg-surface-raised mt-4 h-10 w-48 animate-pulse rounded-lg" />
      )}
      {state.status === 'error' && (
        <p className="text-fg-muted mt-4 text-sm">No se pudo obtener la cotización.</p>
      )}
    </Card>
  )
}
