import type { Currency } from '../lib/format'
import type { PaymentMethod, Sale } from './api'

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: 'Efectivo',
  transfer: 'Transferencia',
  mercado_pago: 'Mercado Pago',
  card: 'Tarjeta',
}

/** "Tarjeta · 6 cuotas" */
export function paymentDescription(sale: Pick<Sale, 'payment_method' | 'installments'>): string {
  const label = PAYMENT_LABELS[sale.payment_method]
  if (!sale.installments) return label
  return `${label} · ${sale.installments} ${sale.installments === 1 ? 'cuota' : 'cuotas'}`
}

/** Convierte entre ARS y USD con `rate` pesos por dólar. */
export function convert(amount: number, from: Currency, to: Currency, rate: number): number {
  if (from === to) return amount
  return from === 'USD' ? amount * rate : amount / rate
}

/** Ganancia de una venta expresada en `currency`, con la cotización guardada en la venta. */
export function profitIn(sale: Sale, currency: Currency): number {
  return convert(Number(sale.profit), sale.currency, currency, Number(sale.exchange_rate))
}

/** "Nº 0042" */
export const formatSaleNumber = (n: number) => `Nº ${String(n).padStart(4, '0')}`

export const isVoided = (sale: Sale) => sale.voided_at !== null
