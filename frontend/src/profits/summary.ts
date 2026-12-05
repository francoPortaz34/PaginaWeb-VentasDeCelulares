import type { Expense } from '../expenses/api'
import { isExpenseVoided } from '../expenses/format'
import type { Currency } from '../lib/format'
import type { Sale } from '../sales/api'
import { convert, isVoided, profitIn } from '../sales/format'

export interface ProfitSummary {
  sales: number
  revenue: number
  /** Ganancia bruta: ventas menos el costo de los equipos vendidos. */
  profit: number
  /** Ganancia sobre costo, en %. null si no hay ventas. */
  margin: number | null
  expenses: number
  /** Ganancia neta: la bruta menos los gastos. */
  net: number
}

/**
 * Totales de las ventas y gastos no anulados, expresados en `currency`. Cada
 * venta y cada gasto se convierte con la cotización guardada en su fecha.
 */
export function summarize(sales: Sale[], expenses: Expense[], currency: Currency): ProfitSummary {
  const valid = sales.filter((sale) => !isVoided(sale))
  const revenue = valid.reduce(
    (total, sale) =>
      total + convert(Number(sale.price), sale.currency, currency, Number(sale.exchange_rate)),
    0,
  )
  const profit = valid.reduce((total, sale) => total + profitIn(sale, currency), 0)
  const cost = revenue - profit
  const spent = expenses
    .filter((expense) => !isExpenseVoided(expense))
    .reduce(
      (total, expense) =>
        total +
        convert(Number(expense.amount), expense.currency, currency, Number(expense.exchange_rate)),
      0,
    )

  return {
    sales: valid.length,
    revenue,
    profit,
    margin: valid.length && cost > 0 ? (profit / cost) * 100 : null,
    expenses: spent,
    net: profit - spent,
  }
}

/**
 * Qué parte de lo facturado quedó de ganancia, en %: 180.000 sobre 1.000.000 → 18.
 * null si no hubo facturación (no hay sobre qué calcularlo).
 */
export function marginOnRevenue(profit: number, revenue: number): number | null {
  return revenue > 0 ? (profit / revenue) * 100 : null
}
