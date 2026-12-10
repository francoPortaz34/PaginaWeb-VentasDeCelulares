import { formatMoney } from '../lib/format'
import type { Device, DeviceStatus, Ownership } from './api'
import { IPHONE_BRAND } from './iphones'

export const STATUS_LABELS: Record<DeviceStatus, string> = {
  available: 'Disponible',
  sold: 'Vendido',
  retired: 'De baja',
}

export const OWNERSHIP_LABELS: Record<Ownership, string> = {
  own: 'Propio',
  consignment: 'Consignación',
}

export function formatStorage(gb: number): string {
  return gb >= 1024 && gb % 1024 === 0 ? `${gb / 1024} TB` : `${gb} GB`
}

/** "iPhone 13". La marca solo se nombra si no es Apple (equipos cargados antes). */
export function deviceName(device: Pick<Device, 'brand' | 'model'>): string {
  return device.brand === IPHONE_BRAND ? device.model : `${device.brand} ${device.model}`
}

/** "US$ 550,00" o "Sin precio". */
export function formatPrice(device: Pick<Device, 'price' | 'price_currency'>): string {
  return device.price && device.price_currency
    ? formatMoney(device.price, device.price_currency)
    : 'Sin precio'
}

/** Se puede vender: está disponible y tiene precio. */
export const isSellable = (device: Device) => device.status === 'available' && !!device.price

/** "87%" */
export const formatBattery = (percent: number) => `${percent}%`

/** Desde este porcentaje la batería se considera en buen estado. */
export const GOOD_BATTERY = 80

/** "128 GB · Azul", sin la batería, que se muestra con su indicador. */
export function deviceSpecs(device: Pick<Device, 'storage_gb' | 'color'>): string {
  return [formatStorage(device.storage_gb), device.color].filter(Boolean).join(' · ')
}

// Colores de iPhone, del nombre más específico al más general (gana el primero que aparece).
// Los oscuros van aclarados para que la silueta se vea sobre el fondo negro.
const TINTS: readonly [string, string][] = [
  ['titanio negro', '#7a7a7d'],
  ['titanio blanco', '#e6e4df'],
  ['titanio desierto', '#c9ad8f'],
  ['titanio azul', '#7d8ba3'],
  ['titanio natural', '#c2bcb2'],
  ['naranja', '#f08a3c'],
  ['verde azulado', '#6fb7b0'],
  ['ultramar', '#7f8ce0'],
  ['azul', '#8fa6c4'],
  ['salvia', '#a9b8a0'],
  ['verde', '#a8c4a2'],
  ['rosa', '#e7b8c0'],
  ['rojo', '#e06666'],
  ['red', '#e06666'],
  ['amarillo', '#f2d974'],
  ['morado', '#b9a6d6'],
  ['violeta', '#b9a6d6'],
  ['purpura', '#b9a6d6'],
  ['lavanda', '#b9a6d6'],
  ['medianoche', '#6b7484'],
  ['grafito', '#7b7e83'],
  ['gris', '#7b7e83'],
  ['negro', '#7a7a7d'],
  ['black', '#7a7a7d'],
  ['blanco', '#ece9e2'],
  ['white', '#ece9e2'],
  ['estelar', '#ece9e2'],
  ['plata', '#d4d6d8'],
  ['dorado', '#d8c39a'],
  ['oro', '#d8c39a'],
  ['natural', '#c2bcb2'],
]

const NEUTRAL_TINT = '#8a8a8a'

/** Color con el que se dibuja la silueta del equipo, según el color que se cargó. */
export function colorTint(color: string | null | undefined): string {
  if (!color) return NEUTRAL_TINT
  const name = color
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
  return TINTS.find(([key]) => name.includes(key))?.[1] ?? NEUTRAL_TINT
}

/** "128 GB · Azul · Batería 87%" */
export function deviceDetails(
  device: Pick<Device, 'storage_gb' | 'color'> & { battery_health?: number | null },
): string {
  const battery = device.battery_health ? `Batería ${formatBattery(device.battery_health)}` : null
  return [formatStorage(device.storage_gb), device.color, battery].filter(Boolean).join(' · ')
}
