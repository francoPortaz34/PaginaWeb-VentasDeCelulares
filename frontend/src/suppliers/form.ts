import { formatMoney, parseAmount, todayIso, type Currency } from '../lib/format'
import type { Debt, DebtInput, Supplier, SupplierInput } from './api'

export const NAME_MAX = 80
export const NOTES_MAX = 500
export const DETAIL_MAX = 120
const PHONE = /^[\d\s()+-]{6,30}$/

// --- Deudas -----------------------------------------------------------------

/** Valores tal como están en los inputs (todo texto). */
export interface DebtFormValues {
  incurred_on: string
  amount: string
  currency: Currency
  detail: string
}

export type DebtErrors = Partial<Record<'incurred_on' | 'amount', string>>

export function emptyDebtValues(): DebtFormValues {
  return { incurred_on: todayIso(), amount: '', currency: 'USD', detail: '' }
}

export function valuesFromDebt(debt: Debt): DebtFormValues {
  return {
    incurred_on: debt.incurred_on,
    amount: debt.amount.replace('.', ','),
    currency: debt.currency,
    detail: debt.detail ?? '',
  }
}

export function validateDebt(values: DebtFormValues): DebtErrors {
  const errors: DebtErrors = {}
  if (!values.incurred_on) errors.incurred_on = 'Ingresá la fecha del pedido'
  const amount = parseAmount(values.amount)
  if (!amount || Number(amount) <= 0)
    errors.amount = 'Ingresá un monto válido, por ejemplo 1500 o 1.250,50'
  return errors
}

/** Solo se llama con los valores validados. */
export function toDebtInput(values: DebtFormValues): DebtInput {
  return {
    incurred_on: values.incurred_on,
    amount: parseAmount(values.amount)!,
    currency: values.currency,
    detail: values.detail.trim() || null,
  }
}

// --- Proveedores ------------------------------------------------------------

export interface SupplierFormValues {
  name: string
  phone: string
  notes: string
  /** Solo en el alta: si ya se le debe algo. */
  has_debt: boolean
  debt: DebtFormValues
}

export interface SupplierErrors {
  name?: string
  phone?: string
  debt?: DebtErrors
}

export function emptySupplierValues(): SupplierFormValues {
  return { name: '', phone: '', notes: '', has_debt: false, debt: emptyDebtValues() }
}

export function valuesFromSupplier(supplier: Supplier): SupplierFormValues {
  return {
    ...emptySupplierValues(),
    name: supplier.name,
    phone: supplier.phone ?? '',
    notes: supplier.notes ?? '',
  }
}

export function validateSupplier(values: SupplierFormValues): SupplierErrors {
  const errors: SupplierErrors = {}
  if (!values.name.trim()) errors.name = 'Ingresá el nombre del proveedor'
  const phone = values.phone.trim()
  if (phone && !PHONE.test(phone)) errors.phone = 'Ingresá solo números, por ejemplo 11 5555-0000'
  if (values.has_debt) {
    const debt = validateDebt(values.debt)
    if (Object.keys(debt).length) errors.debt = debt
  }
  return errors
}

export const hasErrors = (errors: SupplierErrors) => Object.keys(errors).length > 0

/** Solo se llama con los valores validados. */
export function toSupplierInput(values: SupplierFormValues): SupplierInput {
  return {
    name: values.name.trim(),
    phone: values.phone.trim() || null,
    notes: values.notes.trim() || null,
  }
}

/** Lo pendiente de pago, por ejemplo "US$ 1.500,00 + $ 200.000,00". null si no debe nada. */
export function pendingLabel(supplier: Supplier): string | null {
  const parts = [
    Number(supplier.pending_usd) > 0 && formatMoney(supplier.pending_usd, 'USD'),
    Number(supplier.pending_ars) > 0 && formatMoney(supplier.pending_ars, 'ARS'),
  ].filter(Boolean)
  return parts.length ? parts.join(' + ') : null
}

/** Proveedores que coinciden con lo escrito (sin distinguir mayúsculas ni acentos). */
export function matchSuppliers(names: string[], text: string): string[] {
  const normalize = (value: string) =>
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
  const query = normalize(text)
  return names.filter((name) => normalize(name).includes(query))
}
