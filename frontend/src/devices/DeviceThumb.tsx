import { colorTint } from './format'

/**
 * Silueta del equipo pintada con su color, para reconocerlo sin leer. Es la de
 * `IphoneMark` sin los botones y con trazo grueso, para que el color se vea en chico.
 */
export function DeviceThumb({ color }: { color: string | null | undefined }) {
  return (
    <span
      className="border-line bg-surface-raised flex h-11 w-9 shrink-0 items-center justify-center rounded-xl border"
      style={{ color: colorTint(color) }}
      aria-hidden
    >
      <svg viewBox="0 0 52 100" fill="none" stroke="currentColor" className="h-6">
        <rect x="5" y="3" width="42" height="94" rx="10" strokeWidth="7" />
        <rect x="19" y="11" width="14" height="6" rx="3" fill="currentColor" stroke="none" />
      </svg>
    </span>
  )
}
