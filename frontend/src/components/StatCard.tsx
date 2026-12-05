import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from './Card'

interface StatCardProps {
  label: string
  value: ReactNode
  /** Dato secundario debajo del valor, por ejemplo el equivalente en otra moneda. */
  detail?: string
  icon: LucideIcon
  /** Indicador junto al valor, por ejemplo el de ganancia o pérdida. */
  badge?: ReactNode
}

export function StatCard({ label, value, detail, icon: Icon, badge }: StatCardProps) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <p className="text-fg-muted text-sm font-medium">{label}</p>
        <Icon className="text-accent size-5" aria-hidden />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
        {badge}
      </div>
      {detail && <p className="text-fg-muted mt-1 text-sm tabular-nums">{detail}</p>}
    </Card>
  )
}
