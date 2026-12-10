import type { Currency } from '../lib/format'
import type { Device } from './api'
import { deviceName, formatBattery, formatStorage, isSellable } from './format'
import { sortDevices } from './sort'

// Para el cliente, sin centavos cuando el precio es redondo: "US$ 1.100"; si no, "$ 1.800.000,50".
function formatClientPrice(amount: number, currency: Currency): string {
  const cents = Number.isInteger(amount) ? 0 : 2
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency,
    minimumFractionDigits: cents,
    maximumFractionDigits: cents,
  }).format(amount)
}

function shareLine(device: Device): string {
  const details = [
    `${deviceName(device)} ${formatStorage(device.storage_gb)}`,
    device.color,
    device.battery_health && `Batería ${formatBattery(device.battery_health)}`,
  ].filter(Boolean)
  const price = formatClientPrice(Number(device.price), device.price_currency!)
  return `- ${details.join(' · ')}: ${price}`
}

/**
 * Lista para mandarle a un cliente: solo los equipos que se pueden vender (disponibles
 * y con precio), una línea por equipo, ordenados por modelo. null si no hay ninguno.
 */
export function stockShareText(devices: Device[], businessName: string | null): string | null {
  const sellable = sortDevices(devices.filter(isSellable), 'modelo', null)
  if (sellable.length === 0) return null
  const title = businessName ? `iPhone disponibles - ${businessName}` : 'iPhone disponibles'
  return [title, '', ...sellable.map(shareLine)].join('\n')
}
