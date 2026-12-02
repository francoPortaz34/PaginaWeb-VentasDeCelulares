import { describe, expect, it } from 'vitest'
import type { Sale } from '../sales/api'
import { periodLabel, periodRange, shiftPeriod } from './period'
import { summarize } from './summary'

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

  it('suma en la moneda elegida, sin contar anuladas', () => {
    const sales = [
      sale({}),
      sale({ price: '300000.00', currency: 'ARS', profit: '50000.00' }),
      sale({ voided_at: '2026-12-02T10:00:00Z' }),
    ]

    expect(summarize(sales, 'USD')).toEqual({
      sales: 2,
      revenue: 800,
      profit: 150,
      margin: (150 / 650) * 100,
    })
    expect(summarize(sales, 'ARS').profit).toBe(150000)
  })

  it('sin ventas no hay margen', () => {
    expect(summarize([], 'ARS')).toEqual({ sales: 0, revenue: 0, profit: 0, margin: null })
  })
})
