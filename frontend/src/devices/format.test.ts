import { describe, expect, it } from 'vitest'
import { colorTint, deviceDetails, deviceName, deviceSpecs, formatPrice } from './format'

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

describe('deviceSpecs', () => {
  it('capacidad y color, sin la batería', () => {
    expect(deviceSpecs({ storage_gb: 256, color: 'Azul' })).toBe('256 GB · Azul')
    expect(deviceSpecs({ storage_gb: 128, color: null })).toBe('128 GB')
  })
})

describe('colorTint', () => {
  it('reconoce el color sin importar mayúsculas ni tildes', () => {
    expect(colorTint('AZUL')).toBe(colorTint('azul'))
    expect(colorTint('Púrpura')).toBe(colorTint('morado'))
  })

  it('prefiere el nombre más específico', () => {
    expect(colorTint('Titanio negro')).not.toBe(colorTint('Titanio natural'))
    expect(colorTint('Verde azulado')).not.toBe(colorTint('Verde'))
  })

  it('usa un gris neutro si no hay color o no se reconoce', () => {
    expect(colorTint(null)).toBe(colorTint('Turquesa fluo'))
  })
})
