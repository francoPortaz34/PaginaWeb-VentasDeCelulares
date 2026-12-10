import { OWNERSHIP_LABELS } from './format'

/** Etiqueta para los equipos en consignación (los propios no llevan ninguna). */
export function ConsignmentTag() {
  return (
    <span className="border-line text-fg-muted inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap">
      {OWNERSHIP_LABELS.consignment}
    </span>
  )
}
