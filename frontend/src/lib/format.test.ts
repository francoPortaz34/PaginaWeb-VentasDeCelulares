import { describe, expect, it } from 'vitest'
import { formatIsoDate, moneyParts, parseAmount } from './format'

describe('moneyParts', () => {
  it('separa símbolo, parte entera y centavos', () => {
    expect(moneyParts(2840000, 'ARS')).toEqual({
      symbol: '$',
      integer: '2.840.000',
      decimals: ',00',
    })
  })

  it('deja el signo negativo junto al símbolo', () => {
    expect(moneyParts('-1234.5', 'USD')).toEqual({
      symbol: '-US$',
      integer: '1.234',
      decimals: ',50',
    })
  })
})

describe('parseAmount', () => {
  it.each([
    ['550', '550.00'],
    ['550,5', '550.50'],
    ['550.5', '550.50'],
    ['1.234,56', '1234.56'],
    ['1234.56', '1234.56'],
    ['1.234', '1234.00'],
    ['1.234.567', '1234567.00'],
    [' 380000 ', '380000.00'],
  ])('"%s" → %s', (input, expected) => {
    expect(parseAmount(input)).toBe(expected)
  })

  it.each(['', 'abc', '12,345,6', '1,234.5.6', '10,123', '-5'])('rechaza "%s"', (input) => {
    expect(parseAmount(input)).toBeNull()
  })
})

describe('formatIsoDate', () => {
  it('pasa de AAAA-MM-DD a DD/MM/AAAA', () => {
    expect(formatIsoDate('2026-12-01')).toBe('01/12/2026')
  })
})
