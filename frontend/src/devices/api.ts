import { getJson, postJson, putJson } from '../api/client'
import type { Currency } from '../lib/format'

export type DeviceStatus = 'available' | 'sold' | 'retired'

/** Propio del negocio o en consignación (de un tercero). Solo es una marca. */
export type Ownership = 'own' | 'consignment'

/** Lo que carga el usuario. Los montos van como texto decimal ("550.00"). */
export interface DeviceInput {
  brand: string
  model: string
  storage_gb: number
  color: string | null
  /** Salud de la batería en %, como figura en Ajustes del iPhone. */
  battery_health: number | null
  imei: string
  cost: string
  cost_currency: Currency
  /** Sin precio, el equipo está en stock pero no se puede vender. */
  price: string | null
  price_currency: Currency | null
  received_on: string
  supplier: string | null
  notes: string | null
  ownership: Ownership
}

export interface Device extends DeviceInput {
  id: string
  status: DeviceStatus
}

export interface DeviceFilters {
  status?: DeviceStatus
  q?: string
}

export function listDevices({ status, q }: DeviceFilters): Promise<Device[]> {
  const params = new URLSearchParams()
  if (status) params.set('status', status)
  if (q) params.set('q', q)
  return getJson(`/devices?${params}`)
}

export const getDevice = (id: string) => getJson<Device>(`/devices/${id}`)
export const createDevice = (data: DeviceInput) => postJson<Device>('/devices', data)
export const updateDevice = (id: string, data: DeviceInput) =>
  putJson<Device>(`/devices/${id}`, data)
export const retireDevice = (id: string) => postJson<Device>(`/devices/${id}/retire`)
export const restoreDevice = (id: string) => postJson<Device>(`/devices/${id}/restore`)
