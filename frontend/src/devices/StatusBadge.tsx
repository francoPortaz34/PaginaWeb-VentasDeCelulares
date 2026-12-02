import type { DeviceStatus } from './api'
import { STATUS_LABELS } from './format'

const STYLES: Record<DeviceStatus, string> = {
  available: 'bg-success/10 text-success',
  sold: 'bg-accent/10 text-accent',
  retired: 'bg-fg-muted/10 text-fg-muted',
}

export function StatusBadge({ status }: { status: DeviceStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  )
}
