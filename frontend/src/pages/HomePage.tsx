import { DollarSign, Receipt, Smartphone } from 'lucide-react'
import { Card } from '../components/Card'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { StatCard } from '../components/StatCard'
import { DollarRateCard } from '../exchange-rates/DollarRateCard'

export function HomePage() {
  return (
    <>
      <PageHeader title="Inicio" description="Resumen del mes en curso." />

      <DollarRateCard />

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Ventas del mes" value="—" icon={Receipt} />
        <StatCard label="Ganancia del mes" value="—" icon={DollarSign} />
        <StatCard label="Equipos disponibles" value="—" icon={Smartphone} />
      </div>

      <Card className="mt-6">
        <h2 className="mb-4 text-base font-semibold">Últimas ventas</h2>
        <EmptyState message="Todavía no hay ventas registradas." />
      </Card>
    </>
  )
}
