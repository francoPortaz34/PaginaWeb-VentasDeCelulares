import type { Currency } from '../lib/format'
import type { Sale } from '../sales/api'
import { convert, isVoided, profitIn } from '../sales/format'

export interface ProfitSummary {
  sales: number
  revenue: number
  profit: number
  /** Ganancia sobre costo, en %. null si no hay ventas. */
  margin: number | null
}

/**
 * Totales de las ventas no anuladas, expresados en `currency`. Cada venta se
 * convierte con la cotización guardada al momento de venderse.
 */
export function summarize(sales: Sale[], currency: Currency): ProfitSummary {
  const valid = sales.filter((sale) => !isVoided(sale))
  const revenue = valid.reduce(
    (total, sale) =>
      total + convert(Number(sale.price), sale.currency, currency, Number(sale.exchange_rate)),
    0,
  )
  const profit = valid.reduce((total, sale) => total + profitIn(sale, currency), 0)
  const cost = revenue - profit

  return {
    sales: valid.length,
    revenue,
    profit,
    margin: valid.length && cost > 0 ? (profit / cost) * 100 : null,
  }
}
