import { describe, expect, it } from 'vitest'
import type { Device } from '../devices/api'
import type { Sale } from './api'
import { emptySaleValues, toSaleInput, validateStep } from './form'
import { paymentDescription, profitIn } from './format'

const device = {
  id: 'd1',
  price: '550.00',
  price_currency: 'USD',
} as Device

const filled = {
  ...emptySaleValues(device),
  full_name: ' Ana Pérez ',
  document_id: '30.123.456',
  email: 'ana@example.com',
  phone: '11 5555-0000',
  sold_on: '2026-12-02',
}

describe('emptySaleValues', () => {
  it('propone el precio y la moneda del equipo', () => {
    expect(filled.price).toBe('550,00')
    expect(filled.currency).toBe('USD')
  })
})

describe('validateStep', () => {
  it('exige elegir un equipo', () => {
    expect(validateStep(0, emptySaleValues())).toHaveProperty('device')
  })

  it('exige todos los datos del cliente', () => {
    expect(Object.keys(validateStep(1, emptySaleValues(device)))).toEqual([
      'document_id',
      'full_name',
      'email',
      'phone',
    ])
    expect(validateStep(1, filled)).toEqual({})
  })

  it('pide cuotas solo con tarjeta', () => {
    expect(validateStep(2, filled)).toEqual({})
    expect(validateStep(2, { ...filled, payment_method: 'card' })).toHaveProperty('installments')
    expect(validateStep(2, { ...filled, payment_method: 'card', installments: '6' })).toEqual({})
  })

  it('pide los meses solo si se agregó garantía', () => {
    expect(validateStep(2, { ...filled, has_warranty: true })).toHaveProperty('warranty_months')
    expect(validateStep(2, { ...filled, has_warranty: true, warranty_months: '3' })).toEqual({})
  })
})

describe('toSaleInput', () => {
  it('normaliza DNI, montos y campos opcionales', () => {
    expect(toSaleInput({ ...filled, installments: '6', warranty_months: '3' })).toMatchObject({
      device_id: 'd1',
      customer: { full_name: 'Ana Pérez', document_id: '30123456' },
      price: '550.00',
      installments: null,
      warranty_months: null,
      notes: null,
    })
  })

  it('incluye cuotas y garantía cuando corresponden', () => {
    const input = toSaleInput({
      ...filled,
      payment_method: 'card',
      installments: '6',
      has_warranty: true,
      warranty_months: '3',
    })
    expect(input).toMatchObject({ installments: 6, warranty_months: 3 })
  })
})

describe('formato de ventas', () => {
  const sale = { profit: '100.00', currency: 'USD', exchange_rate: '1600.0000' } as Sale

  it('convierte la ganancia con la cotización de la venta', () => {
    expect(profitIn(sale, 'ARS')).toBe(160000)
    expect(profitIn(sale, 'USD')).toBe(100)
  })

  it('describe el pago con cuotas', () => {
    expect(paymentDescription({ payment_method: 'card', installments: 6 })).toBe(
      'Tarjeta · 6 cuotas',
    )
    expect(paymentDescription({ payment_method: 'cash', installments: null })).toBe('Efectivo')
  })
})
