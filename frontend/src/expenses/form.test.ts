import { describe, expect, it } from 'vitest'
import type { Expense } from './api'
import { toExpenseInput, validateExpense, valuesFromExpense } from './form'

const values = {
  spent_on: '2026-12-03',
  description: ' Alquiler ',
  amount: '1.250,5',
  currency: 'ARS' as const,
}

describe('validateExpense', () => {
  it('acepta un gasto completo', () => {
    expect(validateExpense(values)).toEqual({})
  })

  it('exige fecha, descripción y un monto válido', () => {
    expect(
      Object.keys(validateExpense({ ...values, spent_on: '', description: '  ', amount: 'abc' })),
    ).toEqual(['spent_on', 'description', 'amount'])
  })
})

describe('toExpenseInput', () => {
  it('limpia la descripción y normaliza el monto', () => {
    expect(toExpenseInput(values)).toEqual({
      spent_on: '2026-12-03',
      description: 'Alquiler',
      amount: '1250.50',
      currency: 'ARS',
    })
  })
})

describe('valuesFromExpense', () => {
  it('muestra el monto con coma decimal', () => {
    const expense = { ...toExpenseInput(values), id: '1' } as Expense
    expect(valuesFromExpense(expense).amount).toBe('1250,50')
  })
})
