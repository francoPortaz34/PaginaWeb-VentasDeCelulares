import {
  BanknoteArrowDown,
  ChartLine,
  ChevronLeft,
  ChevronRight,
  Receipt,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { EmptyState } from '../components/EmptyState'
import { listExpenses, type Expense } from '../expenses/api'
import { ExpensesList } from '../expenses/ExpensesList'
import { INPUT_CLASS } from '../components/Field'
import { PageHeader } from '../components/PageHeader'
import { Segmented } from '../components/Segmented'
import { Money } from '../components/Money'
import { ProfitTrend } from '../components/ProfitTrend'
import { StatCard } from '../components/StatCard'
import { todayIso, type Currency } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { BalanceCard } from '../profits/BalanceCard'
import {
  periodLabel,
  periodRange,
  shiftPeriod,
  type Period,
  type PeriodKind,
} from '../profits/period'
import { marginOnRevenue, summarize } from '../profits/summary'
import { listSales, type Sale } from '../sales/api'
import { SalesList } from '../sales/SalesList'

const PERIODS = [
  { value: 'day', label: 'Día' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mes' },
] as const satisfies readonly { value: PeriodKind; label: string }[]

const CURRENCIES = [
  { value: 'ARS', label: 'ARS' },
  { value: 'USD', label: 'USD' },
] as const satisfies readonly { value: Currency; label: string }[]

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** Período y moneda viven en la URL: ?periodo=week&fecha=2026-12-02&moneda=USD */
function useProfitParams() {
  const [params, setParams] = useSearchParams()
  const kind = (['day', 'week', 'month'] as const).find((k) => k === params.get('periodo'))
  const date = params.get('fecha') ?? ''
  const period: Period = {
    kind: kind ?? 'month',
    anchor: ISO_DATE.test(date) ? date : todayIso(),
  }
  const currency: Currency = params.get('moneda') === 'USD' ? 'USD' : 'ARS'

  const update = (next: Partial<{ period: Period; currency: Currency }>) => {
    const value = { period, currency, ...next }
    setParams(
      { periodo: value.period.kind, fecha: value.period.anchor, moneda: value.currency },
      { replace: true },
    )
  }

  return { period, currency, update }
}

export function ProfitsPage() {
  const { period, currency, update } = useProfitParams()
  const range = periodRange(period)
  const { state } = useAsync(
    () => Promise.all([listSales(range), listExpenses(range)]),
    `${range.since}|${range.until}`,
    'ganancias',
  )
  const isCurrent = range.since <= todayIso() && todayIso() <= range.until

  return (
    <>
      <PageHeader
        title="Ganancias"
        description="Ventas menos costo de los equipos y gastos, con el dólar oficial de cada día. No incluyen anulaciones."
      />

      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <Segmented
          label="Período"
          options={PERIODS}
          value={period.kind}
          onChange={(kind) => update({ period: { kind, anchor: period.anchor } })}
        />
        <Segmented
          label="Moneda"
          options={CURRENCIES}
          value={currency}
          onChange={(value) => update({ currency: value })}
        />
      </div>

      <Card className="mb-6 flex items-center justify-between gap-3 !p-3">
        <Button
          variant="ghost"
          aria-label="Período anterior"
          onClick={() => update({ period: shiftPeriod(period, -1) })}
        >
          <ChevronLeft className="size-5" aria-hidden />
        </Button>

        <div className="flex min-w-0 flex-col items-center gap-1 text-center">
          <p className="font-semibold">{periodLabel(period)}</p>
          {period.kind === 'day' ? (
            <input
              type="date"
              aria-label="Elegir día"
              value={period.anchor}
              onChange={(e) =>
                ISO_DATE.test(e.target.value) &&
                update({ period: { kind: 'day', anchor: e.target.value } })
              }
              className={`${INPUT_CLASS} !min-h-9 w-auto text-sm [color-scheme:dark]`}
            />
          ) : (
            !isCurrent && (
              <button
                type="button"
                onClick={() => update({ period: { kind: period.kind, anchor: todayIso() } })}
                className="text-accent hover:text-accent-hover text-xs font-medium"
              >
                Volver al actual
              </button>
            )
          )}
        </div>

        <Button
          variant="ghost"
          aria-label="Período siguiente"
          onClick={() => update({ period: shiftPeriod(period, 1) })}
        >
          <ChevronRight className="size-5" aria-hidden />
        </Button>
      </Card>

      {state.status === 'loading' && <div className="bg-surface h-40 animate-pulse rounded-2xl" />}
      {state.status === 'error' && <EmptyState message="No se pudieron cargar las ganancias." />}
      {state.status === 'ready' && (
        <ProfitsReport sales={state.data[0]} expenses={state.data[1]} currency={currency}>
          <BalanceCard range={range} kind={period.kind} currency={currency} />
        </ProfitsReport>
      )}
    </>
  )
}

function ProfitsReport({
  sales,
  expenses,
  currency,
  children,
}: {
  sales: Sale[]
  expenses: Expense[]
  currency: Currency
  /** Bloque entre los totales y el listado de ventas. */
  children: ReactNode
}) {
  const summary = summarize(sales, expenses, currency)

  return (
    <>
      <Card className="from-surface to-surface-raised mb-4 bg-linear-to-br">
        <div className="flex items-start justify-between gap-4">
          <p className="text-fg-muted text-sm font-medium">Ganancia neta del período</p>
          <ChartLine className="text-accent size-5" aria-hidden />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <p
            className={`text-4xl font-semibold tracking-tight tabular-nums md:text-5xl ${
              summary.net < 0 ? 'text-danger' : 'text-accent'
            }`}
          >
            <Money amount={summary.net} currency={currency} />
          </p>
          <ProfitTrend
            profit={summary.net}
            margin={marginOnRevenue(summary.net, summary.revenue)}
          />
        </div>
        {summary.revenue > 0 && (
          <p className="text-fg-muted mt-2 text-xs">Porcentaje sobre lo facturado.</p>
        )}
      </Card>

      <div className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Ventas" value={String(summary.sales)} icon={Receipt} />
        <StatCard
          label="Facturación"
          value={<Money amount={summary.revenue} currency={currency} />}
          icon={Wallet}
        />
        <StatCard
          label="Ganancia bruta"
          value={<Money amount={summary.profit} currency={currency} />}
          detail={summary.margin === null ? undefined : `${summary.margin.toFixed(0)}% sobre costo`}
          icon={TrendingUp}
        />
        <StatCard
          label="Gastos"
          value={<Money amount={summary.expenses} currency={currency} />}
          icon={BanknoteArrowDown}
        />
      </div>

      <div className="mb-8">{children}</div>

      <h2 className="mb-4 text-lg font-semibold">Ventas del período</h2>
      {sales.length === 0 ? (
        <EmptyState message="No hay ventas en este período." />
      ) : (
        <SalesList sales={sales} profitCurrency={currency} />
      )}

      <h2 className="mt-8 mb-4 text-lg font-semibold">Gastos del período</h2>
      {expenses.length === 0 ? (
        <EmptyState message="No hay gastos en este período." />
      ) : (
        <ExpensesList expenses={expenses} />
      )}
    </>
  )
}
