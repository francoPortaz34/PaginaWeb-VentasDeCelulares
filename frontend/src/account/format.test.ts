import { describe, expect, it } from 'vitest'
import { monthLabel, monthTitle, whatsappLink } from './format'

describe('monthLabel', () => {
  it('nombra el mes sin depender de la zona horaria', () => {
    expect(monthLabel('2026-12-01')).toBe('diciembre de 2026')
    expect(monthLabel('2027-01-05')).toBe('enero de 2027')
  })
})

describe('monthTitle', () => {
  it('pone en mayúscula solo la primera letra', () => {
    expect(monthTitle('2026-12-01')).toBe('Diciembre de 2026')
  })
})

describe('whatsappLink', () => {
  it('abre el chat con el mensaje del comprobante', () => {
    const link = whatsappLink('5491112345678', 'Celulares Centro', '2026-12-01')

    expect(link.startsWith('https://wa.me/5491112345678?text=')).toBe(true)
    expect(decodeURIComponent(link.split('text=')[1])).toBe(
      'Hola, soy de Celulares Centro. Te paso el comprobante de pago de diciembre de 2026.',
    )
  })
})
