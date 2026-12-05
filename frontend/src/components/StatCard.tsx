import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from './Card'

interface StatCardProps {
  label: string
  value: ReactNode
  /** Dato secundario debajo del valor, por ejemplo el equivalente en otra moneda. */
  detail?: string
  icon: LucideIcon
}

export function StatCard({ label, value, detail, icon: Icon }: StatCardProps) {
  return (
    <Card>
      <div className="flex items-start justify-between gap-4">
        <p className="text-fg-muted text-sm font-medium">{label}</p>
        <Icon className="text-accent size-5" aria-hidden />
      </div>
      <p className="mt-4 text-3xl font-semibold tracking-tight tabular-nums">{value}</p>
      {detail && <p className="text-fg-muted mt-1 text-sm tabular-nums">{detail}</p>}
    </Card>
  )
}
