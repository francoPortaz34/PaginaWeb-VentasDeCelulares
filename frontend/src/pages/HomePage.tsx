import { DollarSign, Receipt, Smartphone } from 'lucide-react'
import { Link } from 'react-router'
import { Card } from '../components/Card'
import { EmptyState } from '../components/EmptyState'
import { IphoneMark } from '../components/IphoneMark'
import { Money } from '../components/Money'
import { PageHeader } from '../components/PageHeader'
import { ProfitTrend } from '../components/ProfitTrend'
import { StatCard } from '../components/StatCard'
import { listDevices } from '../devices/api'
import { formatMoney, todayIso } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { marginOnRevenue, summarize } from '../profits/summary'
import { listSales } from '../sales/api'
import { isVoided, profitIn } from '../sales/format'
import { SalesList } from '../sales/SalesList'

const RECENT_SALES = 5

/** Primer día del mes en curso (AAAA-MM-01). */
const startOfMonth = () => `${todayIso().slice(0, 7)}-01`

export function HomePage() {
  // Con el volumen de un local alcanza con traer las listas; si crece, va un endpoint de resumen.
  const { state: available } = useAsync(
    () => listDevices({ status: 'available' }),
    'available',
    'inicio-disponibles',
  )
  const { state: monthSales } = useAsync(
    () => listSales({ since: startOfMonth() }),
    startOfMonth(),
    'inicio-ventas-mes',
  )
  const { state: recent } = useAsync(() => listSales(), 'recent', 'inicio-recientes')

  const valid = monthSales.status === 'ready' ? monthSales.data.filter((s) => !isVoided(s)) : null
  const month = valid && summarize(valid, [], 'ARS')
  const profitUsd = valid?.reduce((total, sale) => total + profitIn(sale, 'USD'), 0)

  return (
    <>
      {/* Marca de agua decorativa, detrás del contenido. */}
      <IphoneMark className="text-fg pointer-events-none fixed right-6 bottom-20 -z-10 h-[22rem] opacity-[0.04] md:right-12 md:bottom-10 md:h-[30rem]" />

      <PageHeader title="Inicio" description="Resumen del mes en curso." />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Ventas del mes"
          value={valid ? String(valid.length) : '—'}
          icon={Receipt}
        />
        <StatCard
          label="Ganancia del mes"
          value={month ? <Money amount={month.profit} currency="ARS" /> : '—'}
          badge={
            month && (
              <ProfitTrend
                profit={month.profit}
                margin={marginOnRevenue(month.profit, month.revenue)}
              />
            )
          }
          detail={
            profitUsd === undefined
              ? undefined
              : `≈ ${formatMoney(profitUsd, 'USD')}${month?.revenue ? ' · % sobre lo facturado' : ''}`
          }
          icon={DollarSign}
        />
        <StatCard
          label="Equipos disponibles"
          value={available.status === 'ready' ? String(available.data.length) : '—'}
          icon={Smartphone}
        />
      </div>

      <Card className="mt-6">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold">Últimas ventas</h2>
          <Link to="/ventas" className="text-accent hover:text-accent-hover text-sm font-medium">
            Ver todas
          </Link>
        </div>
        {recent.status === 'ready' && recent.data.length > 0 ? (
          <SalesList sales={recent.data.slice(0, RECENT_SALES)} />
        ) : (
          <EmptyState
            message={
              recent.status === 'loading' ? 'Cargando…' : 'Todavía no hay ventas registradas.'
            }
            action={
              recent.status === 'ready'
                ? { to: '/ventas/nueva', label: 'Registrar la primera venta' }
                : undefined
            }
          />
        )}
      </Card>
    </>
  )
}
