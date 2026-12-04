import { getBlob, getJson, postJson } from '../api/client'
import type { CustomerInput } from '../customers/api'
import type { Currency } from '../lib/format'

export type PaymentMethod = 'cash' | 'transfer' | 'mercado_pago' | 'card'

/** iPhone que el cliente entrega como parte de pago. El valor va en la moneda de la venta. */
export interface TradeInInput {
  model: string
  storage_gb: number
  color: string | null
  battery_health: number | null
  imei: string
  value: string
}

/** Cliente existente (`customer_id`) o nuevo (`customer`), uno de los dos. */
export interface SaleInput {
  device_id: string
  customer_id: string | null
  customer: CustomerInput | null
  sold_on: string
  price: string
  currency: Currency
  payment_method: PaymentMethod
  installments: number | null
  warranty_months: number | null
  notes: string | null
  trade_in: TradeInInput | null
}

export interface Sale {
  id: string
  /** Correlativo por negocio: 1, 2, 3... */
  number: number
  sold_on: string
  price: string
  currency: Currency
  cost: string
  cost_currency: Currency
  exchange_rate: string
  payment_method: PaymentMethod
  installments: number | null
  warranty_months: number | null
  notes: string | null
  voided_at: string | null
  void_reason: string | null
  /** Ganancia en la moneda de la venta. */
  profit: string
  device: {
    id: string
    brand: string
    model: string
    storage_gb: number
    color: string | null
    battery_health: number | null
    imei: string
  }
  customer: { id: string; full_name: string; phone: string | null }
  /** Equipo entregado por el cliente; entra al stock sin precio. */
  trade_in: {
    device_id: string
    brand: string
    model: string
    storage_gb: number
    color: string | null
    battery_health: number | null
    imei: string
    value: string
  } | null
  /** Lo que se paga con la forma de pago: precio menos el equipo entregado. */
  amount_paid: string
}

export interface SaleFilters {
  q?: string
  since?: string
  until?: string
}

export function listSales(filters: SaleFilters = {}): Promise<Sale[]> {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value)
  return getJson(`/sales?${params}`)
}

export const getSale = (id: string) => getJson<Sale>(`/sales/${id}`)
export const registerSale = (data: SaleInput) => postJson<Sale>('/sales', data)
export const getReceipt = (id: string) => getBlob(`/sales/${id}/receipt.pdf`)
export const voidSale = (id: string, reason: string | null) =>
  postJson<Sale>(`/sales/${id}/void`, { reason })
