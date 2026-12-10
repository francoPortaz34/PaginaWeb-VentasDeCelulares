import { describe, expect, it } from 'vitest'
import type { Device } from './api'
import { parseOrder, sortDevices } from './sort'

function device(id: string, overrides: Partial<Device> = {}): Device {
  return {
    id,
    brand: 'Apple',
    model: 'iPhone 13',
    storage_gb: 128,
    color: null,
    battery_health: null,
    imei: '356938035643809',
    cost: '400.00',
    cost_currency: 'USD',
    price: null,
    price_currency: null,
    received_on: '2026-12-01',
    supplier: null,
    notes: null,
    status: 'available',
    ownership: 'own',
    ...overrides,
  }
}

const ids = (devices: Device[]) => devices.map((d) => d.id)

describe('parseOrder', () => {
  it('usa "más recientes" si el valor no es válido', () => {
    expect(parseOrder(null)).toBe('recientes')
    expect(parseOrder('cualquiera')).toBe('recientes')
    expect(parseOrder('precio-desc')).toBe('precio-desc')
  })
})

describe('sortDevices', () => {
  // Como llegan de la API: de la carga más reciente a la más vieja.
  const byDate = [
    device('b', { received_on: '2026-12-05' }),
    device('c', { received_on: '2026-12-01' }),
    device('a', { received_on: '2026-12-05' }),
  ]

  it('ordena por fecha de ingreso y desempata por la carga más reciente', () => {
    expect(ids(sortDevices(byDate, 'recientes', null))).toEqual(['b', 'a', 'c'])
    expect(ids(sortDevices(byDate, 'antiguos', null))).toEqual(['c', 'a', 'b'])
  })

  it('no modifica la lista original', () => {
    sortDevices(byDate, 'antiguos', null)
    expect(ids(byDate)).toEqual(['b', 'c', 'a'])
  })

  it('ordena por modelo del más nuevo al más viejo, y los desconocidos al final', () => {
    const devices = [
      device('11', { model: 'iPhone 11' }),
      device('x', { model: 'iPhone XR' }),
      device('15p', { model: 'iphone 15 pro' }),
      device('15-256', { model: 'iPhone 15', storage_gb: 256 }),
      device('15-128', { model: 'iPhone 15', storage_gb: 128 }),
    ]
    expect(ids(sortDevices(devices, 'modelo', null))).toEqual([
      '15p',
      '15-128',
      '15-256',
      '11',
      'x',
    ])
  })

  it('ordena por precio convirtiendo los dólares, y los sin precio al final', () => {
    const devices = [
      device('sin', {}),
      device('usd', { price: '1000.00', price_currency: 'USD' }),
      device('ars', { price: '1200000.00', price_currency: 'ARS' }),
      device('usd-bajo', { price: '500.00', price_currency: 'USD' }),
    ]
    expect(ids(sortDevices(devices, 'precio-asc', 1500))).toEqual(['usd-bajo', 'ars', 'usd', 'sin'])
    expect(ids(sortDevices(devices, 'precio-desc', 1500))).toEqual([
      'usd',
      'ars',
      'usd-bajo',
      'sin',
    ])
  })

  it('sin cotización, los dólares quedan por encima de los pesos', () => {
    const devices = [
      device('usd', { price: '500.00', price_currency: 'USD' }),
      device('ars', { price: '1200000.00', price_currency: 'ARS' }),
    ]
    expect(ids(sortDevices(devices, 'precio-desc', null))).toEqual(['usd', 'ars'])
  })
})
