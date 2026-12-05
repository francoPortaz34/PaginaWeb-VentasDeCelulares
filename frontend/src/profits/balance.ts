/** Totales de un día, sin acumular, en la moneda pedida. */
export interface BalanceDay {
  day: string
  /** Costo de los equipos que ingresaron ese día (incluye los recibidos en parte de pago). */
  invested: string
  /** Precio de las ventas de ese día. */
  collected: string
  /** Gastos de ese día. */
  spent: string
}

/** Movimientos de un día, ya como números. */
export interface DayMovements {
  collected: number
  invested: number
  spent: number
}

export interface BalancePoint {
  day: string
  /** Lo que pasó ese día. */
  today: DayMovements
  /** Lo acumulado desde el inicio del período hasta ese día. */
  total: DayMovements
  /** Cobrado menos invertido menos gastos, acumulado: positivo = se está ganando. */
  balance: number
}

export function accumulate(days: BalanceDay[]): BalancePoint[] {
  const total: DayMovements = { collected: 0, invested: 0, spent: 0 }
  return days.map(({ day, ...amounts }) => {
    const today = {
      collected: Number(amounts.collected),
      invested: Number(amounts.invested),
      spent: Number(amounts.spent),
    }
    total.collected += today.collected
    total.invested += today.invested
    total.spent += today.spent
    return {
      day,
      today,
      total: { ...total },
      balance: total.collected - total.invested - total.spent,
    }
  })
}

/** Hubo ventas, ingreso de equipos o gastos ese día. */
export const hasMovements = ({ collected, invested, spent }: DayMovements) =>
  collected !== 0 || invested !== 0 || spent !== 0

const STEP_FACTORS = [1, 2, 2.5, 5, 10]

/**
 * Marcas "redondas" del eje vertical que incluyen el cero y cubren [min, max]:
 * 0 / 250.000 / 500.000, nunca 0 / 237.413.
 */
export function niceTicks(min: number, max: number, target = 4): number[] {
  const low = Math.min(0, min)
  const high = Math.max(0, max)
  if (low === high) return [0]

  const rough = (high - low) / target
  const magnitude = 10 ** Math.floor(Math.log10(rough))
  const step = magnitude * STEP_FACTORS.find((f) => f * magnitude >= rough)!
  const ticks: number[] = []
  for (let value = Math.floor(low / step) * step; value <= high + step / 2; value += step) {
    ticks.push(Math.round(value * 100) / 100)
    if (value >= high) break
  }
  return ticks
}
