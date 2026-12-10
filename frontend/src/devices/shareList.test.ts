import { describe, expect, it } from 'vitest'
import type { Device } from './api'
import { stockShareText } from './shareList'

function device(overrides: Partial<Device>): Device {
  return {
    id: crypto.randomUUID(),
    brand: 'Apple',
    model: 'iPhone 13',
    storage_gb: 128,
    color: null,
    battery_health: null,
    imei: '356938035643809',
    cost: '400.00',
    cost_currency: 'USD',
    price: '650.00',
    price_currency: 'USD',
    received_on: '2026-12-01',
    supplier: 'Importadora Sur',
    notes: 'Nota interna',
    status: 'available',
    ownership: 'own',
    ...overrides,
  }
}

describe('stockShareText', () => {
  it('una línea por equipo, ordenada por modelo, con capacidad, color, batería y precio', () => {
    const text = stockShareText(
      [
        device({ color: 'Azul', battery_health: 85 }),
        device({
          model: 'iPhone 16 Pro',
          storage_gb: 1024,
          color: 'Negro',
          price: '1800000.50',
          price_currency: 'ARS',
        }),
      ],
      'Mi local',
    )
    expect(text?.replace(/\u00a0/g, ' ')).toBe(
      [
        'iPhone disponibles - Mi local',
        '',
        '- iPhone 16 Pro 1 TB · Negro: $ 1.800.000,50',
        '- iPhone 13 128 GB · Azul · Batería 85%: US$ 650',
      ].join('\n'),
    )
  })

  it('deja afuera los vendidos, los dados de baja y los que no tienen precio', () => {
    const text = stockShareText(
      [
        device({ model: 'iPhone 15' }),
        device({ model: 'iPhone 14', status: 'sold' }),
        device({ model: 'iPhone 12', status: 'retired' }),
        device({ model: 'iPhone 11', price: null, price_currency: null }),
      ],
      null,
    )
    expect(text?.split('\n')).toHaveLength(3)
    expect(text).toMatch(/^iPhone disponibles\n\n- iPhone 15 128 GB: US\$\s650$/)
  })

  it('no incluye datos internos: costo, IMEI, proveedor, notas ni consignación', () => {
    const text = stockShareText([device({ ownership: 'consignment' })], 'Mi local')!
    expect(text.split('\n')).toHaveLength(3)
    expect(text).not.toMatch(/400|356938035643809|Importadora|Nota interna|onsignaci|ropio/)
  })

  it('devuelve null si no hay nada para ofrecer', () => {
    expect(stockShareText([device({ status: 'sold' })], 'Mi local')).toBeNull()
  })
})
