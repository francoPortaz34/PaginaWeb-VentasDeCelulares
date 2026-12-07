import { getBlob, getJson, putJson } from '../api/client'
import type { Currency } from '../lib/format'
import type { Billing } from './format'

export interface SubscriptionPayment {
  id: string
  paid_on: string
  amount: string
  currency: Currency
  /** Mes que cubre (AAAA-MM-01). */
  month: string
  note: string | null
}

/** Datos para cobrar que carga el administrador. */
export interface PaymentSettings {
  alias: string | null
  cbu: string | null
  holder: string | null
  /** Solo dígitos, con código de país: 5491112345678. */
  whatsapp: string | null
}

export interface Account {
  business_name: string
  status: 'active' | 'suspended'
  monthly_fee: string | null
  fee_currency: Currency
  paid_through: string | null
  billing: Billing
  payments: SubscriptionPayment[]
  payment_settings: PaymentSettings
}

export const getAccount = () => getJson<Account>('/account')
export const renameBusiness = (name: string) => putJson<{ name: string }>('/account/name', { name })
export const downloadExport = () => getBlob('/account/export.xlsx')
