/** Totales de un día, sin acumular, en la moneda pedida. */
export interface BalanceDay {
  day: string
  invested: string
  collected: string
}

/** Valores acumulados desde el inicio del período hasta ese día. */
export interface BalancePoint {
  day: string
  invested: number
  collected: number
  /** Cobrado menos invertido: positivo = ya se recuperó lo invertido. */
  balance: number
}

export function accumulate(days: BalanceDay[]): BalancePoint[] {
  let invested = 0
  let collected = 0
  return days.map(({ day, ...amounts }) => {
    invested += Number(amounts.invested)
    collected += Number(amounts.collected)
    return { day, invested, collected, balance: collected - invested }
  })
}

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
