import { getJson } from '../api/client'
import type { Sale } from '../sales/api'

export interface CustomerInput {
  full_name: string
  phone: string | null
}

export interface Customer extends CustomerInput {
  id: string
}

export interface CustomerSummary extends Customer {
  purchases: number
  last_purchase_on: string | null
}

/** Busca por nombre o teléfono. */
export function listCustomers(q?: string): Promise<CustomerSummary[]> {
  return getJson(`/customers?${new URLSearchParams(q ? { q } : {})}`)
}

export const getCustomer = (id: string) => getJson<CustomerSummary>(`/customers/${id}`)
export const getCustomerSales = (id: string) => getJson<Sale[]>(`/customers/${id}/sales`)
