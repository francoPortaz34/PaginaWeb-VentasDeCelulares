import { ApiError, getJson } from '../api/client'
import type { Sale } from '../sales/api'

export interface CustomerInput {
  full_name: string
  document_id: string
  email: string
  phone: string
}

export interface Customer extends CustomerInput {
  id: string
}

export interface CustomerSummary extends Customer {
  purchases: number
  last_purchase_on: string | null
}

export function listCustomers(q?: string): Promise<CustomerSummary[]> {
  return getJson(`/customers?${new URLSearchParams(q ? { q } : {})}`)
}

export const getCustomer = (id: string) => getJson<CustomerSummary>(`/customers/${id}`)
export const getCustomerSales = (id: string) => getJson<Sale[]>(`/customers/${id}/sales`)

/** Cliente registrado con ese DNI, o null si todavía no existe. */
export async function findCustomerByDocument(documentId: string): Promise<Customer | null> {
  try {
    return await getJson<Customer>(`/customers/by-document/${documentId}`)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}
