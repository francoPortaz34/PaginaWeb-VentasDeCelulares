import { describe, expect, it } from 'vitest'
import { deviceDetails, deviceName, formatPrice } from './format'

describe('deviceName', () => {
  it('en un iPhone muestra solo el modelo', () => {
    expect(deviceName({ brand: 'Apple', model: 'iPhone 15 Pro' })).toBe('iPhone 15 Pro')
  })

  it('a los equipos de otras marcas cargados antes les antepone la marca', () => {
    expect(deviceName({ brand: 'Samsung', model: 'Galaxy S24' })).toBe('Samsung Galaxy S24')
  })
})

describe('deviceDetails', () => {
  it('capacidad y color, si lo hay', () => {
    expect(deviceDetails({ storage_gb: 1024, color: 'Negro' })).toBe('1 TB · Negro')
    expect(deviceDetails({ storage_gb: 128, color: null })).toBe('128 GB')
  })

  it('suma la batería si está cargada', () => {
    expect(deviceDetails({ storage_gb: 128, color: 'Azul', battery_health: 87 })).toBe(
      '128 GB · Azul · Batería 87%',
    )
    expect(deviceDetails({ storage_gb: 128, color: null, battery_health: null })).toBe('128 GB')
  })
})

describe('formatPrice', () => {
  it('muestra el precio o avisa que no tiene', () => {
    expect(formatPrice({ price: '550.00', price_currency: 'USD' })).toMatch(/550,00/)
    expect(formatPrice({ price: null, price_currency: null })).toBe('Sin precio')
  })
})
