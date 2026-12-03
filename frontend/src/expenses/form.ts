import { parseAmount, todayIso, type Currency } from '../lib/format'
import type { Expense, ExpenseInput } from './api'

export const DESCRIPTION_MAX = 120

/** Valores tal como están en los inputs (todo texto). */
export interface ExpenseFormValues {
  spent_on: string
  description: string
  amount: string
  currency: Currency
}

export type ExpenseField = keyof ExpenseFormValues
export type ExpenseErrors = Partial<Record<ExpenseField, string>>

export function emptyExpenseValues(): ExpenseFormValues {
  return { spent_on: todayIso(), description: '', amount: '', currency: 'ARS' }
}

export function valuesFromExpense(expense: Expense): ExpenseFormValues {
  return {
    spent_on: expense.spent_on,
    description: expense.description,
    amount: expense.amount.replace('.', ','),
    currency: expense.currency,
  }
}

export function validateExpense(values: ExpenseFormValues): ExpenseErrors {
  const errors: ExpenseErrors = {}
  if (!values.spent_on) errors.spent_on = 'Ingresá la fecha del gasto'
  if (!values.description.trim()) errors.description = 'Describí el gasto, por ejemplo "Alquiler"'
  if (!parseAmount(values.amount))
    errors.amount = 'Ingresá un monto válido, por ejemplo 450 o 1.250,50'
  return errors
}

/** Solo se llama con los valores validados. */
export function toExpenseInput(values: ExpenseFormValues): ExpenseInput {
  return {
    spent_on: values.spent_on,
    description: values.description.trim(),
    amount: parseAmount(values.amount)!,
    currency: values.currency,
  }
}
