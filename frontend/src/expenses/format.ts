import type { Expense } from './api'

export const isExpenseVoided = (expense: Pick<Expense, 'voided_at'>) => expense.voided_at !== null
