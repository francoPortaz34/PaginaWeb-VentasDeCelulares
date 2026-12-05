import { formatBattery, GOOD_BATTERY } from './format'

/** Pila con el nivel de salud: verde desde 80 %, ámbar por debajo. */
export function BatteryIndicator({ percent }: { percent: number }) {
  const good = percent >= GOOD_BATTERY
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums ${
        good ? 'text-success' : 'text-warning'
      }`}
    >
      <span
        className="inline-flex h-3 w-6 rounded-[3px] border-[1.5px] border-current p-px"
        aria-hidden
      >
        <span className="rounded-[1px] bg-current" style={{ width: `${percent}%` }} />
      </span>
      <span className="sr-only">Batería </span>
      {formatBattery(percent)}
    </span>
  )
}
