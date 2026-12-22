import { formatIsoDate } from '../lib/format'

/**
 * Suscripción mensual: cada comercio tiene su propio vencimiento. El primero es el
 * fin de la prueba gratis y cada pago lo corre un mes. Desde el día siguiente al
 * vencimiento, sin pago, la cuenta figura como "suspendida temporalmente" (solo es
 * un aviso: la suspensión la hace el administrador).
 */

/** paid: falta para el vencimiento · due: vence en 5 días o menos · overdue: ya venció. */
export type BillingState = 'paid' | 'due' | 'overdue'

export interface Billing {
  state: BillingState
  /** Día en que tiene que pagar (AAAA-MM-DD). */
  due_date: string
  /** Sin pagos todavía: el vencimiento es el fin de la prueba gratis. */
  trial: boolean
}

const STATE_LABELS: Record<BillingState, string> = {
  paid: 'Al día',
  due: 'Pendiente de pago',
  overdue: 'Suspendida temporalmente',
}

/** Etiqueta del estado de pago. Durante la prueba dice "Prueba gratis". */
export function billingLabel({ state, trial }: Billing): string {
  return trial && state !== 'overdue' ? 'Prueba gratis' : STATE_LABELS[state]
}

/** Aviso de arriba de las pantallas: qué vence y cuándo. null si todavía no hace falta. */
export function billingNotice({ state, due_date, trial }: Billing): {
  title?: string
  text: string
} | null {
  const day = formatIsoDate(due_date)
  if (state === 'paid') return null
  if (state === 'due') {
    return { text: trial ? `Tu prueba gratis termina el ${day}.` : `Tu cuota vence el ${day}.` }
  }
  return {
    title: 'Cuenta suspendida temporalmente:',
    text: trial
      ? `tu prueba gratis terminó el ${day}.`
      : `no se registró el pago de la cuota que vencía el ${day}.`,
  }
}

/**
 * Un mes después de `iso`, el mismo día o, si ese mes no lo tiene, su último día
 * (31/01 → 28/02). Igual que el backend al registrar un pago.
 */
export function addMonth(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const next = new Date(Date.UTC(year, month, Math.min(day, lastDay)))
  return next.toISOString().slice(0, 10)
}

/** Enlace de WhatsApp con el mensaje armado para mandar el comprobante. */
export function whatsappLink(phone: string, businessName: string, dueDate: string): string {
  const text =
    `Hola, soy de ${businessName}. Te paso el comprobante de pago` +
    ` de la cuota que vence el ${formatIsoDate(dueDate)}.`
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
