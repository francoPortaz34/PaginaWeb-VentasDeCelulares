/**
 * Suscripción mensual: todos los comercios vencen el día 5. Desde el 6, sin pago,
 * la cuenta figura como "suspendida temporalmente" (solo es un aviso).
 */

/** paid: mes en curso pago · due: falta pagar, antes del 5 · overdue: pasó el 5. */
export type BillingState = 'paid' | 'due' | 'overdue'

export interface Billing {
  state: BillingState
  /** Primer mes sin pagar (AAAA-MM-01). */
  next_month: string
  /** Vencimiento de ese mes (AAAA-MM-05). */
  due_date: string
}

export const BILLING_LABELS: Record<BillingState, string> = {
  paid: 'Al día',
  due: 'Pendiente de pago',
  overdue: 'Suspendida temporalmente',
}

const monthFormat = new Intl.DateTimeFormat('es-AR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

/** "2026-12-01" → "diciembre de 2026" */
export function monthLabel(iso: string): string {
  return monthFormat.format(new Date(`${iso.slice(0, 7)}-01T00:00:00Z`))
}

/** "2026-12-01" → "Diciembre de 2026", para títulos y renglones. */
export function monthTitle(iso: string): string {
  const label = monthLabel(iso)
  return label.charAt(0).toUpperCase() + label.slice(1)
}

/** Enlace de WhatsApp con el mensaje armado para mandar el comprobante. */
export function whatsappLink(phone: string, businessName: string, month: string): string {
  const text = `Hola, soy de ${businessName}. Te paso el comprobante de pago de ${monthLabel(month)}.`
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
}

/** "Celulares Centro - 2026-12-07.xlsx", sin los caracteres que Windows no acepta en un nombre. */
export function exportFileName(businessName: string, isoDate: string): string {
  const safe = businessName
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  return `${safe || 'Mis datos'} - ${isoDate}.xlsx`
}
