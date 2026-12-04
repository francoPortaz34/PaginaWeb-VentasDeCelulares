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

/** "128 GB · Azul" */
export function deviceDetails(device: Pick<Device, 'storage_gb' | 'color'>): string {
  return [formatStorage(device.storage_gb), device.color].filter(Boolean).join(' · ')
}
