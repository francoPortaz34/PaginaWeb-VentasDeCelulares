import type { Device } from './api'
import { IPHONE_MODELS } from './iphones'

export type DeviceOrder = 'recientes' | 'antiguos' | 'modelo' | 'precio-asc' | 'precio-desc'

export const DEVICE_ORDERS = [
  { value: 'recientes', label: 'Más recientes' },
  { value: 'antiguos', label: 'Más antiguos' },
  { value: 'modelo', label: 'Modelo' },
  { value: 'precio-asc', label: 'Precio: menor a mayor' },
  { value: 'precio-desc', label: 'Precio: mayor a menor' },
] as const satisfies readonly { value: DeviceOrder; label: string }[]

export const DEFAULT_ORDER: DeviceOrder = 'recientes'

export function parseOrder(value: string | null): DeviceOrder {
  return DEVICE_ORDERS.some((order) => order.value === value)
    ? (value as DeviceOrder)
    : DEFAULT_ORDER
}

// Posición en la lista de la app (del más nuevo al más viejo). Los modelos que no
// están en la lista van al final, en orden alfabético.
const MODEL_RANK = new Map(IPHONE_MODELS.map((model, index) => [model.toLowerCase(), index]))
const modelRank = (device: Device) =>
  MODEL_RANK.get(device.model.trim().toLowerCase()) ?? IPHONE_MODELS.length

/** Precio comparable entre monedas: en pesos con `usdRate`; sin cotización, USD va arriba. */
function priceKey(device: Device, usdRate: number | null): number | null {
  if (!device.price || !device.price_currency) return null
  const price = Number(device.price)
  if (device.price_currency === 'ARS') return price
  return usdRate ? price * usdRate : price + Number.MAX_SAFE_INTEGER / 2
}

/**
 * Ordena una copia de la lista. La API la entrega de la carga más reciente a la
 * más vieja: ese orden desempata siempre. Los equipos sin precio van al final al
 * ordenar por precio.
 */
export function sortDevices(
  devices: Device[],
  order: DeviceOrder,
  usdRate: number | null,
): Device[] {
  const loaded = new Map(devices.map((device, index) => [device.id, index]))
  const newest = (a: Device, b: Device) =>
    b.received_on.localeCompare(a.received_on) || loaded.get(a.id)! - loaded.get(b.id)!

  const compare: Record<DeviceOrder, (a: Device, b: Device) => number> = {
    recientes: newest,
    antiguos: (a, b) => newest(b, a),
    modelo: (a, b) =>
      modelRank(a) - modelRank(b) ||
      a.model.localeCompare(b.model, 'es') ||
      a.storage_gb - b.storage_gb ||
      newest(a, b),
    'precio-asc': (a, b) => byPrice(a, b, 1),
    'precio-desc': (a, b) => byPrice(a, b, -1),
  }

  function byPrice(a: Device, b: Device, direction: 1 | -1): number {
    const pa = priceKey(a, usdRate)
    const pb = priceKey(b, usdRate)
    if (pa === null || pb === null)
      return (pa === null ? 1 : 0) - (pb === null ? 1 : 0) || newest(a, b)
    return (pa - pb) * direction || newest(a, b)
  }

  return [...devices].sort(compare[order])
}
