import { describe, expect, it } from 'vitest'
import {
  addMonth,
  billingLabel,
  billingNotice,
  exportFileName,
  whatsappLink,
  type Billing,
} from './format'

const billing = (changes: Partial<Billing>): Billing => ({
  state: 'paid',
  due_date: '2026-12-29',
  trial: false,
  ...changes,
})

describe('billingLabel', () => {
  it('muestra la prueba gratis mientras no venció', () => {
    expect(billingLabel(billing({ trial: true }))).toBe('Prueba gratis')
    expect(billingLabel(billing({ trial: true, state: 'due' }))).toBe('Prueba gratis')
  })

  it('usa el estado de pago fuera de la prueba o cuando ya venció', () => {
    expect(billingLabel(billing({}))).toBe('Al día')
    expect(billingLabel(billing({ state: 'due' }))).toBe('Pendiente de pago')
    expect(billingLabel(billing({ trial: true, state: 'overdue' }))).toBe(
      'Suspendida temporalmente',
    )
  })
})

describe('billingNotice', () => {
  it('no avisa nada si falta para el vencimiento', () => {
    expect(billingNotice(billing({}))).toBeNull()
  })

  it('avisa cuándo vence la cuota o termina la prueba', () => {
    expect(billingNotice(billing({ state: 'due' }))?.text).toBe('Tu cuota vence el 29/12/2026.')
    expect(billingNotice(billing({ state: 'due', trial: true }))?.text).toBe(
      'Tu prueba gratis termina el 29/12/2026.',
    )
  })

  it('marca la cuenta como suspendida temporalmente al vencer', () => {
    expect(billingNotice(billing({ state: 'overdue', trial: true }))).toEqual({
      title: 'Cuenta suspendida temporalmente:',
      text: 'tu prueba gratis terminó el 29/12/2026.',
    })
    expect(billingNotice(billing({ state: 'overdue' }))?.text).toBe(
      'no se registró el pago de la cuota que vencía el 29/12/2026.',
    )
  })
})

describe('addMonth', () => {
  it('pasa al mismo día del mes siguiente, también de diciembre a enero', () => {
    expect(addMonth('2026-12-22')).toBe('2027-01-22')
  })

  it('usa el último día si el mes siguiente es más corto', () => {
    expect(addMonth('2027-01-31')).toBe('2027-02-28')
    expect(addMonth('2028-01-30')).toBe('2028-02-29')
    expect(addMonth('2027-03-31')).toBe('2027-04-30')
  })
})

describe('whatsappLink', () => {
  it('abre el chat con el mensaje del comprobante', () => {
    const link = whatsappLink('5491112345678', 'Celulares Centro', '2026-12-22')

    expect(link.startsWith('https://wa.me/5491112345678?text=')).toBe(true)
    expect(decodeURIComponent(link.split('text=')[1])).toBe(
      'Hola, soy de Celulares Centro. Te paso el comprobante de pago de la cuota que vence el 22/12/2026.',
    )
  })
})

describe('exportFileName', () => {
  it('usa el nombre del negocio y la fecha', () => {
    expect(exportFileName('Celulares Centro', '2026-12-07')).toBe(
      'Celulares Centro - 2026-12-07.xlsx',
    )
  })

  it('saca los caracteres que no puede tener un archivo', () => {
    expect(exportFileName('iPhone/Store\\: "Centro"', '2026-12-07')).toBe(
      'iPhone Store Centro - 2026-12-07.xlsx',
    )
    expect(exportFileName(' ?? ', '2026-12-07')).toBe('Mis datos - 2026-12-07.xlsx')
  })
})
