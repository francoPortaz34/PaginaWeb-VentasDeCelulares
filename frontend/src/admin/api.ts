import type { PaymentSettings, SubscriptionPayment } from '../account/api'
import type { Billing } from '../account/format'
import { getJson, postJson, putJson } from '../api/client'
import type { Currency } from '../lib/format'

export interface Business {
  id: string
  name: string
  status: 'active' | 'suspended'
  created_at: string
  owner_name: string | null
  owner_email: string | null
  monthly_fee: string | null
  fee_currency: Currency
  paid_through: string | null
  billing: Billing
}

export interface BusinessInput {
  business_name: string
  owner_name: string
  owner_email: string
}

export const listBusinesses = () => getJson<Business[]>('/admin/businesses')
export const createBusiness = (data: BusinessInput) => postJson<Business>('/admin/businesses', data)
export const suspendBusiness = (id: string) => postJson<Business>(`/admin/businesses/${id}/suspend`)
export const reactivateBusiness = (id: string) =>
  postJson<Business>(`/admin/businesses/${id}/reactivate`)

export interface PaymentInput {
  amount: string
  currency: Currency
  /** Cualquier día del mes que se paga (AAAA-MM-DD). */
  month: string
  paid_on: string
  note: string | null
}

export const listPayments = (id: string) =>
  getJson<SubscriptionPayment[]>(`/admin/businesses/${id}/payments`)
export const registerPayment = (id: string, data: PaymentInput) =>
  postJson<Business>(`/admin/businesses/${id}/payments`, data)
export const setFee = (id: string, monthly_fee: string | null, fee_currency: Currency) =>
  putJson<Business>(`/admin/businesses/${id}/fee`, { monthly_fee, fee_currency })

export const getPaymentSettings = () => getJson<PaymentSettings>('/admin/payment-settings')
export const savePaymentSettings = (data: PaymentSettings) =>
  putJson<PaymentSettings>('/admin/payment-settings', data)
