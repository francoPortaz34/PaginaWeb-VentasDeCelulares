import type { Device, DeviceStatus } from './api'

export const STATUS_LABELS: Record<DeviceStatus, string> = {
  available: 'Disponible',
  sold: 'Vendido',
  retired: 'De baja',
}

export function formatStorage(gb: number): string {
  return gb >= 1024 && gb % 1024 === 0 ? `${gb / 1024} TB` : `${gb} GB`
}

/** "iPhone 13 · 128 GB · Azul" */
export function deviceSpecs(device: Pick<Device, 'model' | 'storage_gb' | 'color'>): string {
  return [device.model, formatStorage(device.storage_gb), device.color].filter(Boolean).join(' · ')
}
