import { getJson, postJson, putJson } from '../api/client'
import type { Currency } from '../lib/format'

/** Lo que se le debe al proveedor por un pedido. El monto va como texto decimal. */
export interface DebtInput {
  incurred_on: string
  amount: string
  currency: Currency
  detail: string | null
}

export interface Debt extends DebtInput {
  id: string
  supplier_id: string
  paid_on: string | null
  /** Gasto registrado al pagarla, si se eligió registrarlo. */
  expense_id: string | null
}

export interface SupplierInput {
  name: string
  phone: string | null
  notes: string | null
}

export interface Supplier extends SupplierInput {
  id: string
  /** Total pendiente de pago en cada moneda. */
  pending_ars: string
  pending_usd: string
  pending_debts: number
}

export const listSuppliers = (q?: string) =>
  getJson<Supplier[]>(`/suppliers${q ? `?${new URLSearchParams({ q })}` : ''}`)
export const getSupplier = (id: string) => getJson<Supplier>(`/suppliers/${id}`)
export const createSupplier = (data: SupplierInput & { debt: DebtInput | null }) =>
  postJson<Supplier>('/suppliers', data)
export const updateSupplier = (id: string, data: SupplierInput) =>
  putJson<Supplier>(`/suppliers/${id}`, data)
export const removeSupplier = (id: string) => postJson<void>(`/suppliers/${id}/remove`)

export const listDebts = (supplierId: string) => getJson<Debt[]>(`/suppliers/${supplierId}/debts`)
export const addDebt = (supplierId: string, data: DebtInput) =>
  postJson<Debt>(`/suppliers/${supplierId}/debts`, data)
export const updateDebt = (debt: Debt, data: DebtInput) =>
  putJson<Debt>(`/suppliers/${debt.supplier_id}/debts/${debt.id}`, data)
export const voidDebt = (debt: Debt) =>
  postJson<void>(`/suppliers/${debt.supplier_id}/debts/${debt.id}/void`)
export const payDebt = (debt: Debt, paidOn: string, registerExpense: boolean) =>
  postJson<Debt>(`/suppliers/${debt.supplier_id}/debts/${debt.id}/pay`, {
    paid_on: paidOn,
    register_expense: registerExpense,
  })
