import { describe, expect, it } from 'vitest'
import type { Supplier } from './api'
import {
  emptySupplierValues,
  matchSuppliers,
  pendingLabel,
  toDebtInput,
  toSupplierInput,
  validateDebt,
  validateSupplier,
} from './form'

const debt = { incurred_on: '2026-12-02', amount: '1.500', currency: 'USD' as const, detail: '' }

describe('validateDebt', () => {
  it('acepta una deuda completa', () => {
    expect(validateDebt(debt)).toEqual({})
  })

  it('exige fecha y un monto mayor a cero', () => {
    expect(Object.keys(validateDebt({ ...debt, incurred_on: '', amount: '0' }))).toEqual([
      'incurred_on',
      'amount',
    ])
    expect(validateDebt({ ...debt, amount: 'abc' }).amount).toBeDefined()
  })
})

describe('validateSupplier', () => {
  const values = { ...emptySupplierValues(), name: 'Importadora Sur', debt }

  it('solo exige el nombre', () => {
    expect(validateSupplier(values)).toEqual({})
    expect(validateSupplier({ ...values, name: '  ' }).name).toBeDefined()
  })

  it('valida el teléfono si se carga', () => {
    expect(validateSupplier({ ...values, phone: 'abc' }).phone).toBeDefined()
    expect(validateSupplier({ ...values, phone: '11 5555-0000' })).toEqual({})
  })

  it('valida la deuda solo si se indicó que hay una', () => {
    const noAmount = { ...values, debt: { ...debt, amount: '' } }
    expect(validateSupplier(noAmount)).toEqual({})
    expect(validateSupplier({ ...noAmount, has_debt: true }).debt?.amount).toBeDefined()
  })
})

describe('conversión para la API', () => {
  it('limpia los textos y deja vacíos como null', () => {
    expect(
      toSupplierInput({ ...emptySupplierValues(), name: ' Sur ', phone: ' ', notes: ' Martes ' }),
    ).toEqual({ name: 'Sur', phone: null, notes: 'Martes' })
    expect(toDebtInput({ ...debt, detail: ' Pedido 3 iPhone ' })).toEqual({
      incurred_on: '2026-12-02',
      amount: '1500.00',
      currency: 'USD',
      detail: 'Pedido 3 iPhone',
    })
  })
})

describe('pendingLabel', () => {
  const supplier: Supplier = {
    id: '1',
    name: 'Sur',
    phone: null,
    notes: null,
    pending_ars: '0',
    pending_usd: '0',
    pending_debts: 0,
  }

  it('no muestra nada si no se debe', () => {
    expect(pendingLabel(supplier)).toBeNull()
  })

  it('suma lo pendiente de cada moneda por separado', () => {
    expect(pendingLabel({ ...supplier, pending_usd: '1500.00', pending_ars: '200000.00' })).toMatch(
      /^US\$\s1\.500,00 \+ \$\s200\.000,00$/,
    )
  })
})

describe('matchSuppliers', () => {
  const names = ['Importadora Sur', 'Celulares Núñez', 'Distribuidora Oeste']

  it('sin texto muestra todos', () => {
    expect(matchSuppliers(names, '  ')).toEqual(names)
  })

  it('filtra por cualquier parte del nombre, sin mayúsculas ni acentos', () => {
    expect(matchSuppliers(names, 'nunez')).toEqual(['Celulares Núñez'])
    expect(matchSuppliers(names, 'DORA')).toEqual(['Importadora Sur', 'Distribuidora Oeste'])
  })
})
