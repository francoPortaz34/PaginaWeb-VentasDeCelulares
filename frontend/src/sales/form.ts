import { parseAmount, todayIso, type Currency } from '../lib/format'
import type { Device } from '../devices/api'
import type { PaymentMethod, SaleInput } from './api'

/** Valores tal como están en los inputs (todo texto). */
export interface SaleFormValues {
  device: Device | null
  full_name: string
  document_id: string
  email: string
  phone: string
  price: string
  currency: Currency
  payment_method: PaymentMethod
  installments: string
  sold_on: string
  has_warranty: boolean
  warranty_months: string
  notes: string
}

export type SaleField = keyof SaleFormValues
export type SaleErrors = Partial<Record<SaleField, string>>

export const STEPS = [
  { title: 'Equipo', fields: ['device'] },
  { title: 'Cliente', fields: ['document_id', 'full_name', 'email', 'phone'] },
  { title: 'Pago', fields: ['price', 'installments', 'sold_on', 'warranty_months'] },
] as const satisfies readonly { title: string; fields: readonly SaleField[] }[]

export const CUSTOMER_STEP = 1

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const PHONE = /^[\d\s()+-]{6,30}$/

export function emptySaleValues(device: Device | null = null): SaleFormValues {
  return {
    device,
    full_name: '',
    document_id: '',
    email: '',
    phone: '',
    price: device ? device.price.replace('.', ',') : '',
    currency: device?.price_currency ?? 'USD',
    payment_method: 'cash',
    installments: '',
    sold_on: todayIso(),
    has_warranty: false,
    warranty_months: '',
    notes: '',
  }
}

/** Solo los dígitos del DNI: acepta "30.123.456". */
export const documentDigits = (text: string) => text.replace(/\D/g, '')

export const isCompleteDocument = (text: string) => /^\d{7,8}$/.test(documentDigits(text))

const isWholeNumber = (text: string, min: number, max: number) =>
  /^\d+$/.test(text) && Number(text) >= min && Number(text) <= max

function fieldError(field: SaleField, values: SaleFormValues): string | null {
  switch (field) {
    case 'device':
      return values.device ? null : 'Elegí el equipo que se vende'
    case 'document_id':
      return isCompleteDocument(values.document_id) ? null : 'El DNI debe tener 7 u 8 dígitos'
    case 'full_name':
      return values.full_name.trim() ? null : 'Ingresá el nombre completo'
    case 'email':
      return EMAIL.test(values.email.trim()) ? null : 'Ingresá un correo válido'
    case 'phone':
      return PHONE.test(values.phone.trim()) ? null : 'Ingresá un teléfono válido'
    case 'price':
      return parseAmount(values.price)
        ? null
        : 'Ingresá un monto válido, por ejemplo 450 o 1.250,50'
    case 'installments':
      return values.payment_method !== 'card' || isWholeNumber(values.installments, 1, 48)
        ? null
        : 'Indicá las cuotas (de 1 a 48)'
    case 'sold_on':
      return values.sold_on ? null : 'Ingresá la fecha de la venta'
    case 'warranty_months':
      return !values.has_warranty || isWholeNumber(values.warranty_months, 1, 120)
        ? null
        : 'Indicá los meses de garantía (de 1 a 120)'
    default:
      return null
  }
}

export function validateStep(step: number, values: SaleFormValues): SaleErrors {
  const errors: SaleErrors = {}
  for (const field of STEPS[step].fields) {
    const error = fieldError(field, values)
    if (error) errors[field] = error
  }
  return errors
}

/** Solo se llama con todos los pasos validados. */
export function toSaleInput(values: SaleFormValues): SaleInput {
  return {
    device_id: values.device!.id,
    customer: {
      full_name: values.full_name.trim(),
      document_id: documentDigits(values.document_id),
      email: values.email.trim(),
      phone: values.phone.trim(),
    },
    sold_on: values.sold_on,
    price: parseAmount(values.price)!,
    currency: values.currency,
    payment_method: values.payment_method,
    installments: values.payment_method === 'card' ? Number(values.installments) : null,
    warranty_months: values.has_warranty ? Number(values.warranty_months) : null,
    notes: values.notes.trim() || null,
  }
}
