import { CircleAlert, CircleCheck, Table2 } from 'lucide-react'
import { useState } from 'react'
import { Card } from '../components/Card'
import { EmptyState } from '../components/EmptyState'
import { formatIsoDate, formatMoney, type Currency } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { getBalance } from './api'
import { accumulate, type BalancePoint } from './balance'
import { BalanceChart } from './BalanceChart'
import type { DateRange, PeriodKind } from './period'

interface BalanceCardProps {
  range: DateRange
  kind: PeriodKind
  currency: Currency
}

/** Inversión en equipos contra lo cobrado por ventas en el período. */
export function BalanceCard({ range, kind, currency }: BalanceCardProps) {
  const { state } = useAsync(
    () => getBalance(range, currency),
    `${range.since}|${range.until}|${currency}`,
    'balance',
  )
  const [showTable, setShowTable] = useState(false)

  if (state.status === 'loading')
    return <div className="bg-surface h-72 animate-pulse rounded-2xl" />
  if (state.status === 'error') return <EmptyState message="No se pudo cargar el balance." />

  const points = accumulate(state.data)
  const last = points[points.length - 1]

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold">Inversión vs. ventas</h2>
          <p className="text-fg-muted mt-1 text-sm">
            Lo cobrado por ventas menos lo invertido en equipos que ingresaron en el período.
          </p>
        </div>
        <BalanceStatus balance={last.balance} currency={currency} />
      </div>

      {kind === 'day' ? (
        <p className="text-fg-muted mt-6 text-sm">
          Cobrado:{' '}
          <span className="text-fg tabular-nums">{formatMoney(last.collected, currency)}</span>
          {' · '}
          Invertido:{' '}
          <span className="text-fg tabular-nums">{formatMoney(last.invested, currency)}</span>. La
          evolución se grafica por semana o por mes.
        </p>
      ) : (
        <>
          <div className="mt-6">
            <BalanceChart points={points} currency={currency} />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="text-fg-muted flex gap-4">
              <span className="inline-flex items-center gap-2">
                <span className="bg-success h-0.5 w-4 rounded-full" aria-hidden />
                Recuperado
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="bg-danger h-0.5 w-4 rounded-full" aria-hidden />
                Falta recuperar
              </span>
            </div>
            <button
              type="button"
              onClick={() => setShowTable((v) => !v)}
              aria-expanded={showTable}
              className="text-accent hover:text-accent-hover inline-flex items-center gap-1.5 font-medium"
            >
              <Table2 className="size-4" aria-hidden />
              {showTable ? 'Ocultar tabla' : 'Ver tabla'}
            </button>
          </div>
          {showTable && <BalanceTable points={points} currency={currency} />}
        </>
      )}
    </Card>
  )
}

/** Estado con ícono y texto: el color nunca es la única señal. */
function BalanceStatus({ balance, currency }: { balance: number; currency: Currency }) {
  const recovered = balance >= 0
  const Icon = recovered ? CircleCheck : CircleAlert
  return (
    <div className="text-right">
      <p
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
          recovered ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'
        }`}
      >
        <Icon className="size-3.5" aria-hidden />
        {recovered ? 'Ganando' : 'Todavía no recupera lo invertido'}
      </p>
      <p className="mt-2 text-2xl font-semibold tracking-tight">{formatMoney(balance, currency)}</p>
    </div>
  )
}

function BalanceTable({ points, currency }: { points: BalancePoint[]; currency: Currency }) {
  return (
    <div className="border-line mt-4 max-h-80 overflow-auto rounded-xl border">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface-raised text-fg-muted sticky top-0 text-xs tracking-wide uppercase">
          <tr>
            <th className="px-4 py-2 font-medium">Día</th>
            <th className="px-4 py-2 text-right font-medium">Invertido</th>
            <th className="px-4 py-2 text-right font-medium">Cobrado</th>
            <th className="px-4 py-2 text-right font-medium">Balance</th>
          </tr>
        </thead>
        <tbody className="divide-line divide-y tabular-nums">
          {points.map((p) => (
            <tr key={p.day}>
              <td className="text-fg-muted px-4 py-2">{formatIsoDate(p.day)}</td>
              <td className="px-4 py-2 text-right">{formatMoney(p.invested, currency)}</td>
              <td className="px-4 py-2 text-right">{formatMoney(p.collected, currency)}</td>
              <td className="px-4 py-2 text-right font-medium">
                {formatMoney(p.balance, currency)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
