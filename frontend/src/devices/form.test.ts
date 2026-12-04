import { describe, expect, it } from 'vitest'
import {
  batteryError,
  emptyValues,
  estimatedMargin,
  imeiError,
  toDeviceInput,
  validateStep,
} from './form'

const filled = {
  ...emptyValues(),
  brand: ' Apple ',
  model: 'iPhone 13',
  storage_gb: '128',
  imei: '356938035643809',
  cost: '400',
  price: '1.250,5',
  received_on: '2026-12-02',
  supplier: '  ',
}

describe('validateStep', () => {
  it('pide los datos obligatorios del paso', () => {
    expect(Object.keys(validateStep(0, emptyValues()))).toEqual(['model', 'storage_gb'])
  })

  it('la marca es siempre Apple', () => {
    expect(emptyValues().brand).toBe('Apple')
  })

  it('no marca errores con el paso completo', () => {
    expect(validateStep(0, filled)).toEqual({})
    expect(validateStep(2, filled)).toEqual({})
  })
})

describe('imeiError', () => {
  it('indica cuántos dígitos faltan', () => {
    expect(imeiError('3569380356')).toBe('Faltan 5 dígitos')
  })

  it('detecta un dígito mal tipeado', () => {
    expect(imeiError('356938035643808')).toMatch(/no es válido/)
  })

  it('acepta un IMEI válido', () => {
    expect(imeiError('356938035643809')).toBeNull()
  })
})

describe('precio de venta', () => {
  it('es opcional', () => {
    expect(validateStep(2, { ...filled, price: '' })).toEqual({})
    expect(toDeviceInput({ ...filled, price: '' })).toMatchObject({
      price: null,
      price_currency: null,
    })
  })

  it('si se carga, tiene que ser válido', () => {
    expect(validateStep(2, { ...filled, price: 'abc' })).toHaveProperty('price')
  })
})

describe('batteryError', () => {
  it('es opcional', () => {
    expect(batteryError('')).toBeNull()
  })

  it('acepta un porcentaje de 1 a 100', () => {
    expect(batteryError('87')).toBeNull()
    expect(batteryError('100')).toBeNull()
  })

  it('rechaza valores fuera de rango', () => {
    for (const text of ['0', '101', '8.5']) expect(batteryError(text)).toMatch(/1 a 100/)
  })
})

describe('toDeviceInput', () => {
  it('limpia textos y normaliza montos para la API', () => {
    expect(toDeviceInput(filled)).toMatchObject({
      brand: 'Apple',
      storage_gb: 128,
      cost: '400.00',
      price: '1250.50',
      supplier: null,
      color: null,
      battery_health: null,
    })
    expect(toDeviceInput({ ...filled, battery_health: '87' }).battery_health).toBe(87)
  })
})

describe('estimatedMargin', () => {
  it('calcula la ganancia con la misma moneda', () => {
    expect(estimatedMargin({ ...filled, cost: '400', price: '500' })).toEqual({
      amount: 100,
      percent: 25,
    })
  })

  it('no calcula si las monedas son distintas', () => {
    expect(estimatedMargin({ ...filled, price_currency: 'ARS' })).toBeNull()
  })
})
