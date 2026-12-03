import { getJson, postJson, putJson } from '../api/client'
import type { Currency } from '../lib/format'

/** Lo que carga el usuario. El monto va como texto decimal ("1250.50"). */
export interface ExpenseInput {
  spent_on: string
  description: string
  amount: string
  currency: Currency
}

export interface Expense extends ExpenseInput {
  id: string
  /** Dólar oficial vigente en la fecha del gasto. */
  exchange_rate: string
  voided_at: string | null
  void_reason: string | null
}

export interface ExpenseFilters {
  q?: string
  since?: string
  until?: string
}

export function listExpenses(filters: ExpenseFilters = {}): Promise<Expense[]> {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value)
  return getJson(`/expenses?${params}`)
}

export const getExpense = (id: string) => getJson<Expense>(`/expenses/${id}`)
export const createExpense = (data: ExpenseInput) => postJson<Expense>('/expenses', data)
export const updateExpense = (id: string, data: ExpenseInput) =>
  putJson<Expense>(`/expenses/${id}`, data)
export const voidExpense = (id: string, reason: string | null) =>
  postJson<Expense>(`/expenses/${id}/void`, { reason })

export const isExpenseVoided = (expense: Expense) => expense.voided_at !== null
