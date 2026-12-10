import { parseAmount, todayIso, type Currency } from '../lib/format'
import type { Device, DeviceInput, Ownership } from './api'
import { IMEI_LENGTH, isValidImei } from './imei'
import { IPHONE_BRAND } from './iphones'

/** Valores tal como están en los inputs (todo texto). */
export interface DeviceFormValues {
  brand: string
  model: string
  storage_gb: string
  color: string
  battery_health: string
  imei: string
  cost: string
  cost_currency: Currency
  price: string
  price_currency: Currency
  received_on: string
  supplier: string
  notes: string
  ownership: Ownership
}

export type FieldName = keyof DeviceFormValues
export type FormErrors = Partial<Record<FieldName, string>>

export const STEPS = [
  { title: 'Equipo', fields: ['model', 'storage_gb', 'color', 'battery_health'] },
  { title: 'IMEI', fields: ['imei'] },
  { title: 'Precios', fields: ['cost', 'price'] },
  { title: 'Detalles', fields: ['received_on', 'ownership', 'supplier', 'notes'] },
] as const satisfies readonly { title: string; fields: readonly FieldName[] }[]

export const IMEI_STEP = 1

export function emptyValues(): DeviceFormValues {
  return {
    brand: IPHONE_BRAND,
    model: '',
    storage_gb: '',
    color: '',
    battery_health: '',
    imei: '',
    cost: '',
    cost_currency: 'USD',
    price: '',
    price_currency: 'USD',
    received_on: todayIso(),
    supplier: '',
    notes: '',
    ownership: 'own',
  }
}

export function valuesFromDevice(device: Device): DeviceFormValues {
  const amount = (value: string) => value.replace('.', ',')
  return {
    brand: device.brand,
    model: device.model,
    storage_gb: String(device.storage_gb),
    color: device.color ?? '',
    battery_health: device.battery_health?.toString() ?? '',
    imei: device.imei,
    cost: amount(device.cost),
    cost_currency: device.cost_currency,
    price: device.price ? amount(device.price) : '',
    price_currency: device.price_currency ?? device.cost_currency,
    received_on: device.received_on,
    supplier: device.supplier ?? '',
    notes: device.notes ?? '',
    ownership: device.ownership,
  }
}

export function imeiError(imei: string): string | null {
  if (!imei) return 'Ingresá el IMEI'
  if (imei.length !== IMEI_LENGTH) return `Faltan ${IMEI_LENGTH - imei.length} dígitos`
  if (!isValidImei(imei)) return 'El IMEI no es válido: revisá que esté bien escrito'
  return null
}

/** Opcional: si se carga, un entero de 1 a 100. */
export function batteryError(text: string): string | null {
  if (!text) return null
  const percent = Number(text)
  return Number.isInteger(percent) && percent >= 1 && percent <= 100
    ? null
    : 'Ingresá un porcentaje de 1 a 100'
}

function fieldError(field: FieldName, values: DeviceFormValues): string | null {
  switch (field) {
    case 'brand':
      return values.brand.trim() ? null : 'Ingresá la marca'
    case 'model':
      return values.model.trim() ? null : 'Ingresá el modelo'
    case 'storage_gb':
      return values.storage_gb ? null : 'Elegí la capacidad'
    case 'battery_health':
      return batteryError(values.battery_health)
    case 'imei':
      return imeiError(values.imei)
    case 'cost':
      return parseAmount(values.cost) ? null : 'Ingresá un monto válido, por ejemplo 450 o 1.250,50'
    case 'price':
      // Opcional: sin precio el equipo no se puede vender hasta que se le ponga uno.
      return !values.price.trim() || parseAmount(values.price)
        ? null
        : 'Ingresá un monto válido, por ejemplo 450 o 1.250,50'
    case 'received_on':
      return values.received_on ? null : 'Ingresá la fecha de ingreso'
    default:
      return null
  }
}

export function validateStep(step: number, values: DeviceFormValues): FormErrors {
  const errors: FormErrors = {}
  for (const field of STEPS[step].fields) {
    const error = fieldError(field, values)
    if (error) errors[field] = error
  }
  return errors
}

/** Solo se llama con todos los pasos validados. */
export function toDeviceInput(values: DeviceFormValues): DeviceInput {
  const optional = (text: string) => text.trim() || null
  return {
    brand: values.brand.trim(),
    model: values.model.trim(),
    storage_gb: Number(values.storage_gb),
    color: optional(values.color),
    battery_health: values.battery_health ? Number(values.battery_health) : null,
    imei: values.imei,
    cost: parseAmount(values.cost)!,
    cost_currency: values.cost_currency,
    price: parseAmount(values.price),
    price_currency: parseAmount(values.price) ? values.price_currency : null,
    received_on: values.received_on,
    supplier: optional(values.supplier),
    notes: optional(values.notes),
    ownership: values.ownership,
  }
}

/** Ganancia estimada si costo y precio están en la misma moneda. */
export function estimatedMargin(
  values: DeviceFormValues,
): { amount: number; percent: number } | null {
  const cost = parseAmount(values.cost)
  const price = parseAmount(values.price)
  if (!cost || !price || values.cost_currency !== values.price_currency) return null

  const amount = Number(price) - Number(cost)
  const percent = Number(cost) > 0 ? (amount / Number(cost)) * 100 : 0
  return { amount, percent }
}
