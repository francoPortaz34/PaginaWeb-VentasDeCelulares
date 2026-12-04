import { describe, expect, it } from 'vitest'
import type { Device } from '../devices/api'
import type { Sale } from './api'
import { amountToPay, emptySaleValues, toSaleInput, validateStep } from './form'
import { paymentDescription, profitIn } from './format'

const device = {
  id: 'd1',
  price: '550.00',
  price_currency: 'USD',
} as Device

const filled = {
  ...emptySaleValues(device),
  full_name: ' Ana Pérez ',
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

  it('exige el nombre del cliente nuevo; el teléfono es opcional', () => {
    expect(Object.keys(validateStep(1, emptySaleValues(device)))).toEqual(['full_name'])
    expect(validateStep(1, { ...filled, phone: '' })).toEqual({})
    expect(validateStep(1, { ...filled, phone: 'abc' })).toHaveProperty('phone')
  })

  it('acepta un cliente registrado sin pedir datos', () => {
    const customer = { id: 'c1', full_name: 'Ana Pérez', phone: null }
    expect(validateStep(1, { ...emptySaleValues(device), customer })).toEqual({})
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
  it('arma un cliente nuevo y normaliza montos y campos opcionales', () => {
    expect(toSaleInput({ ...filled, installments: '6', warranty_months: '3' })).toMatchObject({
      device_id: 'd1',
      customer_id: null,
      customer: { full_name: 'Ana Pérez', phone: '11 5555-0000' },
      price: '550.00',
      installments: null,
      warranty_months: null,
      notes: null,
    })
  })

  it('usa el id del cliente registrado', () => {
    const customer = { id: 'c1', full_name: 'Ana Pérez', phone: null }
    expect(toSaleInput({ ...filled, customer })).toMatchObject({
      customer_id: 'c1',
      customer: null,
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

describe('parte de pago', () => {
  const withTradeIn = {
    ...filled,
    has_trade_in: true,
    trade_in_model: ' iPhone 12 ',
    trade_in_storage_gb: '64',
    trade_in_imei: '351756051523993',
    trade_in_value: '200',
  }

  it('sin parte de pago no pide nada más', () => {
    expect(validateStep(2, filled)).toEqual({})
    expect(toSaleInput(filled).trade_in).toBeNull()
  })

  it('pide modelo, capacidad, IMEI y valor del equipo entregado', () => {
    expect(Object.keys(validateStep(2, { ...filled, has_trade_in: true }))).toEqual([
      'trade_in_model',
      'trade_in_storage_gb',
      'trade_in_imei',
      'trade_in_value',
    ])
    expect(validateStep(2, withTradeIn)).toEqual({})
  })

  it('el valor no puede superar el precio', () => {
    expect(validateStep(2, { ...withTradeIn, trade_in_value: '551' })).toHaveProperty(
      'trade_in_value',
    )
  })

  it('descuenta el equipo entregado de lo que se paga', () => {
    expect(amountToPay(withTradeIn)).toBe(350)
    expect(amountToPay(filled)).toBe(550)
  })

  it('arma los datos para la API', () => {
    expect(toSaleInput({ ...withTradeIn, trade_in_battery_health: '81' }).trade_in).toEqual({
      model: 'iPhone 12',
      storage_gb: 64,
      color: null,
      battery_health: 81,
      imei: '351756051523993',
      value: '200.00',
    })
  })
})
