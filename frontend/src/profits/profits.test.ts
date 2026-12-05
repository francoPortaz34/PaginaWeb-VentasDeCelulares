import { describe, expect, it } from 'vitest'
import type { Expense } from '../expenses/api'
import type { Sale } from '../sales/api'
import { periodLabel, periodRange, shiftPeriod } from './period'
import { marginOnRevenue, summarize } from './summary'

describe('periodRange', () => {
  it('día: solo esa fecha', () => {
    expect(periodRange({ kind: 'day', anchor: '2026-12-02' })).toEqual({
      since: '2026-12-02',
      until: '2026-12-02',
    })
  })

  it('semana: de lunes a domingo', () => {
    // 02/12/2026 es miércoles.
    expect(periodRange({ kind: 'week', anchor: '2026-12-02' })).toEqual({
      since: '2026-11-30',
      until: '2026-12-06',
    })
    // Un domingo pertenece a la semana que empezó el lunes anterior.
    expect(periodRange({ kind: 'week', anchor: '2026-12-06' }).since).toBe('2026-11-30')
  })

  it('mes: del 1 al último día', () => {
    expect(periodRange({ kind: 'month', anchor: '2026-02-15' })).toEqual({
      since: '2026-02-01',
      until: '2026-02-28',
    })
  })
})

describe('shiftPeriod', () => {
  it('avanza y retrocede según el tipo', () => {
    expect(shiftPeriod({ kind: 'day', anchor: '2026-12-31' }, 1).anchor).toBe('2027-01-01')
    expect(shiftPeriod({ kind: 'week', anchor: '2026-12-02' }, -1).anchor).toBe('2026-11-25')
    expect(shiftPeriod({ kind: 'month', anchor: '2026-01-31' }, 1).anchor).toBe('2026-02-01')
    expect(shiftPeriod({ kind: 'month', anchor: '2026-01-15' }, -1).anchor).toBe('2025-12-01')
  })
})

describe('periodLabel', () => {
  it('describe el período en castellano', () => {
    expect(periodLabel({ kind: 'day', anchor: '2026-12-02' })).toMatch(/^Miércoles.*2.*diciembre/)
    expect(periodLabel({ kind: 'week', anchor: '2026-12-02' })).toBe('30/11 al 06/12')
    expect(periodLabel({ kind: 'month', anchor: '2026-12-02' })).toMatch(/^Diciembre.*2026/)
  })
})

describe('summarize', () => {
  const sale = (overrides: Partial<Sale>) =>
    ({
      price: '500.00',
      currency: 'USD',
      profit: '100.00',
      exchange_rate: '1000.0000',
      voided_at: null,
      ...overrides,
    }) as Sale

  const expense = (overrides: Partial<Expense>) =>
    ({
      amount: '20000.00',
      currency: 'ARS',
      exchange_rate: '1000.0000',
      voided_at: null,
      ...overrides,
    }) as Expense

  it('suma en la moneda elegida, sin contar anuladas', () => {
    const sales = [
      sale({}),
      sale({ price: '300000.00', currency: 'ARS', profit: '50000.00' }),
      sale({ voided_at: '2026-12-02T10:00:00Z' }),
    ]

    expect(summarize(sales, [], 'USD')).toEqual({
      sales: 2,
      revenue: 800,
      profit: 150,
      margin: (150 / 650) * 100,
      expenses: 0,
      net: 150,
    })
    expect(summarize(sales, [], 'ARS').profit).toBe(150000)
  })

  it('descuenta los gastos no anulados de la ganancia neta', () => {
    const expenses = [
      expense({}),
      expense({ amount: '30.00', currency: 'USD' }),
      expense({ voided_at: '2026-12-02T10:00:00Z' }),
    ]

    const summary = summarize([sale({})], expenses, 'USD')

    expect(summary.expenses).toBe(50)
    expect(summary.profit).toBe(100)
    expect(summary.net).toBe(50)
  })

  it('sin ventas no hay margen, y los gastos dejan la neta en negativo', () => {
    expect(summarize([], [expense({})], 'ARS')).toEqual({
      sales: 0,
      revenue: 0,
      profit: 0,
      margin: null,
      expenses: 20000,
      net: -20000,
    })
  })
})

describe('marginOnRevenue', () => {
  it('es la ganancia sobre lo facturado, en %', () => {
    expect(marginOnRevenue(180000, 1000000)).toBe(18)
    expect(marginOnRevenue(-50000, 1000000)).toBe(-5)
  })

  it('sin facturación no hay porcentaje', () => {
    expect(marginOnRevenue(-80000, 0)).toBeNull()
  })
})
