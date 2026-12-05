import { CircleAlert, CircleCheck, Table2 } from 'lucide-react'
import { useState } from 'react'
import { Card } from '../components/Card'
import { EmptyState } from '../components/EmptyState'
import { Money } from '../components/Money'
import { formatIsoDate, formatMoney, type Currency } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { getBalance } from './api'
import { accumulate, hasMovements, type BalancePoint, type DayMovements } from './balance'
import { BalanceChart } from './BalanceChart'
import type { DateRange, PeriodKind } from './period'

interface BalanceCardProps {
  range: DateRange
  kind: PeriodKind
  currency: Currency
}

/** Plata que entra (ventas) contra la que sale (equipos y gastos) en el período. */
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
        <div className="max-w-xl">
          <h2 className="font-semibold">Entradas y salidas de plata</h2>
          <p className="text-fg-muted mt-1 text-sm">
            La línea sube con lo que cobrás por ventas y baja con lo que invertís en equipos y pagás
            en gastos.
          </p>
        </div>
        <BalanceStatus balance={last.balance} currency={currency} />
      </div>

      <Totals totals={last.total} currency={currency} />

      {kind === 'day' ? (
        <p className="text-fg-muted mt-4 text-sm">La evolución se grafica por semana o por mes.</p>
      ) : (
        <>
          <div className="mt-6">
            <BalanceChart points={points} currency={currency} />
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="text-fg-muted flex flex-wrap gap-x-4 gap-y-1">
              <span className="inline-flex items-center gap-2">
                <span className="bg-success h-0.5 w-4 rounded-full" aria-hidden />
                Ganando
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="bg-danger h-0.5 w-4 rounded-full" aria-hidden />
                Falta recuperar
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="bg-fg size-2 rounded-full" aria-hidden />
                Día con movimientos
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

      <p className="text-fg-muted/80 mt-4 text-xs">
        Invertido: costo de los equipos que ingresaron al stock en el período, incluidos los
        recibidos en parte de pago.
      </p>
    </Card>
  )
}

/** Lo que entró y lo que salió en el período, con su signo. */
function Totals({ totals, currency }: { totals: DayMovements; currency: Currency }) {
  const items = [
    { label: 'Cobrado por ventas', sign: '+', value: totals.collected, color: 'text-success' },
    { label: 'Invertido en equipos', sign: '−', value: totals.invested, color: 'text-danger' },
    { label: 'Gastos', sign: '−', value: totals.spent, color: 'text-danger' },
  ]
  return (
    <dl className="mt-5 grid gap-3 sm:grid-cols-3">
      {items.map(({ label, sign, value, color }) => (
        <div key={label} className="border-line bg-canvas/40 rounded-xl border px-4 py-3">
          <dt className="text-fg-muted text-xs font-medium">{label}</dt>
          <dd className="mt-1 text-lg font-semibold">
            <span className={`mr-1 ${color}`} aria-hidden>
              {sign}
            </span>
            <Money amount={value} currency={currency} />
          </dd>
        </div>
      ))}
    </dl>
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
      <p className="mt-2 text-2xl font-semibold tracking-tight">
        <Money amount={balance} currency={currency} />
      </p>
    </div>
  )
}

/** Un renglón por día con movimientos: lo de ese día y el balance acumulado. */
function BalanceTable({ points, currency }: { points: BalancePoint[]; currency: Currency }) {
  const rows = points.filter((p) => hasMovements(p.today))
  if (rows.length === 0)
    return <p className="text-fg-muted mt-4 text-sm">No hubo movimientos en el período.</p>

  const amount = (value: number) => (value ? formatMoney(value, currency) : '—')
  return (
    <div className="border-line mt-4 max-h-80 overflow-auto rounded-xl border">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface-raised text-fg-muted sticky top-0 text-xs tracking-wide uppercase">
          <tr>
            <th className="px-4 py-2 font-medium">Día</th>
            <th className="px-4 py-2 text-right font-medium">Cobrado</th>
            <th className="px-4 py-2 text-right font-medium">Equipos</th>
            <th className="px-4 py-2 text-right font-medium">Gastos</th>
            <th className="px-4 py-2 text-right font-medium">Balance</th>
          </tr>
        </thead>
        <tbody className="divide-line divide-y tabular-nums">
          {rows.map((p) => (
            <tr key={p.day}>
              <td className="text-fg-muted px-4 py-2">{formatIsoDate(p.day)}</td>
              <td className="px-4 py-2 text-right">{amount(p.today.collected)}</td>
              <td className="px-4 py-2 text-right">{amount(p.today.invested)}</td>
              <td className="px-4 py-2 text-right">{amount(p.today.spent)}</td>
              <td
                className={`px-4 py-2 text-right font-medium ${p.balance < 0 ? 'text-danger' : ''}`}
              >
                {formatMoney(p.balance, currency)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
