import { describe, expect, it } from 'vitest'
import { accumulate, hasMovements, niceTicks } from './balance'

describe('accumulate', () => {
  const points = accumulate([
    { day: '2026-12-01', invested: '400000.00', collected: '0', spent: '0' },
    { day: '2026-12-02', invested: '0', collected: '250000.00', spent: '50000.00' },
    { day: '2026-12-03', invested: '0', collected: '300000.00', spent: '0' },
  ])

  it('sube con lo cobrado y baja con lo invertido y los gastos', () => {
    expect(points.map((p) => p.balance)).toEqual([-400000, -200000, 100000])
  })

  it('guarda lo de cada día y lo acumulado', () => {
    expect(points[1].today).toEqual({ collected: 250000, invested: 0, spent: 50000 })
    expect(points[2].total).toEqual({ collected: 550000, invested: 400000, spent: 50000 })
  })
})

describe('hasMovements', () => {
  it('distingue los días sin movimientos', () => {
    expect(hasMovements({ collected: 0, invested: 0, spent: 0 })).toBe(false)
    expect(hasMovements({ collected: 0, invested: 0, spent: 10 })).toBe(true)
  })
})

describe('niceTicks', () => {
  it('usa pasos redondos e incluye el cero', () => {
    expect(niceTicks(-400000, 150000)).toEqual([-400000, -200000, 0, 200000])
    expect(niceTicks(0, 950)).toEqual([0, 250, 500, 750, 1000])
  })

  it('cubre rangos solo negativos o solo positivos desde el cero', () => {
    expect(niceTicks(-80, -20)).toEqual([-80, -60, -40, -20, 0])
    expect(niceTicks(10, 30)).toEqual([0, 10, 20, 30])
  })

  it('sin movimiento queda solo el cero', () => {
    expect(niceTicks(0, 0)).toEqual([0])
  })
})
