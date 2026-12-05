import type { DeviceStatus } from './api'
import { STATUS_LABELS } from './format'

type BadgeKind = DeviceStatus | 'unpriced'

const STYLES: Record<BadgeKind, string> = {
  available: 'border-success/30 text-success',
  unpriced: 'border-accent/35 text-accent',
  sold: 'border-fg-muted/30 text-fg',
  retired: 'border-line text-fg-muted',
}

const LABELS: Record<BadgeKind, string> = { ...STATUS_LABELS, unpriced: 'Sin precio' }

interface StatusBadgeProps {
  status: DeviceStatus
  /** Un equipo disponible sin precio se marca aparte: no se puede vender. */
  unpriced?: boolean
}

export function StatusBadge({ status, unpriced = false }: StatusBadgeProps) {
  const kind: BadgeKind = status === 'available' && unpriced ? 'unpriced' : status
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${STYLES[kind]}`}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden />
      {LABELS[kind]}
    </span>
  )
}
