import type { Device, DeviceStatus } from './api'
import { IPHONE_BRAND } from './iphones'

export const STATUS_LABELS: Record<DeviceStatus, string> = {
  available: 'Disponible',
  sold: 'Vendido',
  retired: 'De baja',
}

export function formatStorage(gb: number): string {
  return gb >= 1024 && gb % 1024 === 0 ? `${gb / 1024} TB` : `${gb} GB`
}

/** "iPhone 13". La marca solo se nombra si no es Apple (equipos cargados antes). */
export function deviceName(device: Pick<Device, 'brand' | 'model'>): string {
  return device.brand === IPHONE_BRAND ? device.model : `${device.brand} ${device.model}`
}

/** "87%" */
export const formatBattery = (percent: number) => `${percent}%`

/** "128 GB · Azul · Batería 87%" */
export function deviceDetails(
  device: Pick<Device, 'storage_gb' | 'color'> & { battery_health?: number | null },
): string {
  const battery = device.battery_health ? `Batería ${formatBattery(device.battery_health)}` : null
  return [formatStorage(device.storage_gb), device.color, battery].filter(Boolean).join(' · ')
}
