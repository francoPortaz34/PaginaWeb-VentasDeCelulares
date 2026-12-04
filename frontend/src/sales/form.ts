import { parseAmount, todayIso, type Currency } from '../lib/format'
import type { Customer } from '../customers/api'
import type { Device } from '../devices/api'
import { batteryError, imeiError } from '../devices/form'
import type { PaymentMethod, SaleInput } from './api'

/** Valores tal como están en los inputs (todo texto). */
export interface SaleFormValues {
  device: Device | null
  /** Cliente registrado elegido de las sugerencias; null si es un cliente nuevo. */
  customer: Customer | null
  full_name: string
  phone: string
  price: string
  currency: Currency
  payment_method: PaymentMethod
  installments: string
  sold_on: string
  has_warranty: boolean
  warranty_months: string
  notes: string
  /** Parte de pago: el cliente entrega un iPhone. */
  has_trade_in: boolean
  trade_in_model: string
  trade_in_storage_gb: string
  trade_in_color: string
  trade_in_battery_health: string
  trade_in_imei: string
  trade_in_value: string
}

export type SaleField = keyof SaleFormValues
export type SaleErrors = Partial<Record<SaleField, string>>

export const STEPS = [
  { title: 'Equipo', fields: ['device'] },
  { title: 'Cliente', fields: ['full_name', 'phone'] },
  {
    title: 'Pago',
    fields: [
      'price',
      'trade_in_model',
      'trade_in_storage_gb',
      'trade_in_battery_health',
      'trade_in_imei',
      'trade_in_value',
      'installments',
      'sold_on',
      'warranty_months',
    ],
  },
] as const satisfies readonly { title: string; fields: readonly SaleField[] }[]

export const CUSTOMER_STEP = 1
export const PAYMENT_STEP = 2

const PHONE = /^[\d\s()+-]{6,30}$/

export function emptySaleValues(device: Device | null = null): SaleFormValues {
  return {
    device,
    customer: null,
    full_name: '',
    phone: '',
    price: device?.price?.replace('.', ',') ?? '',
    currency: device?.price_currency ?? 'USD',
    payment_method: 'cash',
    installments: '',
    sold_on: todayIso(),
    has_warranty: false,
    warranty_months: '',
    notes: '',
    has_trade_in: false,
    trade_in_model: '',
    trade_in_storage_gb: '',
    trade_in_color: '',
    trade_in_battery_health: '',
    trade_in_imei: '',
    trade_in_value: '',
  }
}

/** Lo que paga el cliente con la forma de pago: el precio menos el equipo entregado. */
export function amountToPay(values: SaleFormValues): number | null {
  const price = parseAmount(values.price)
  if (!price) return null
  const tradeIn = values.has_trade_in ? parseAmount(values.trade_in_value) : null
  return Number(price) - (tradeIn ? Number(tradeIn) : 0)
}

const isWholeNumber = (text: string, min: number, max: number) =>
  /^\d+$/.test(text) && Number(text) >= min && Number(text) <= max

function fieldError(field: SaleField, values: SaleFormValues): string | null {
  switch (field) {
    case 'device':
      return values.device ? null : 'Elegí el equipo que se vende'
    case 'full_name':
      return values.customer || values.full_name.trim() ? null : 'Ingresá el nombre completo'
    case 'phone':
      // Opcional: solo se valida si se escribió algo.
      return values.customer || !values.phone.trim() || PHONE.test(values.phone.trim())
        ? null
        : 'Ingresá un teléfono válido'
    case 'price':
      return parseAmount(values.price)
        ? null
        : 'Ingresá un monto válido, por ejemplo 450 o 1.250,50'
    case 'trade_in_model':
      return !values.has_trade_in || values.trade_in_model.trim()
        ? null
        : 'Ingresá el modelo del equipo que entrega'
    case 'trade_in_storage_gb':
      return !values.has_trade_in || values.trade_in_storage_gb ? null : 'Elegí la capacidad'
    case 'trade_in_battery_health':
      return values.has_trade_in ? batteryError(values.trade_in_battery_health) : null
    case 'trade_in_imei':
      return values.has_trade_in ? imeiError(values.trade_in_imei) : null
    case 'trade_in_value': {
      if (!values.has_trade_in) return null
      const value = parseAmount(values.trade_in_value)
      if (!value || Number(value) <= 0) return 'Ingresá cuánto le reconocés por el equipo'
      const price = parseAmount(values.price)
      return price && Number(value) > Number(price)
        ? 'No puede superar el precio de la venta'
        : null
    }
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
    customer_id: values.customer?.id ?? null,
    customer: values.customer
      ? null
      : { full_name: values.full_name.trim(), phone: values.phone.trim() || null },
    sold_on: values.sold_on,
    price: parseAmount(values.price)!,
    currency: values.currency,
    payment_method: values.payment_method,
    installments: values.payment_method === 'card' ? Number(values.installments) : null,
    warranty_months: values.has_warranty ? Number(values.warranty_months) : null,
    notes: values.notes.trim() || null,
    trade_in: values.has_trade_in
      ? {
          model: values.trade_in_model.trim(),
          storage_gb: Number(values.trade_in_storage_gb),
          color: values.trade_in_color.trim() || null,
          battery_health: values.trade_in_battery_health
            ? Number(values.trade_in_battery_health)
            : null,
          imei: values.trade_in_imei,
          value: parseAmount(values.trade_in_value)!,
        }
      : null,
  }
}
