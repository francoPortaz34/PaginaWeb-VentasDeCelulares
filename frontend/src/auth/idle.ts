/** Cierre de sesión por inactividad (definido con el cliente: 30 minutos). */

export const IDLE_LIMIT_MS = 30 * 60 * 1000
const STORAGE_KEY = 'last-activity'

/**
 * Última actividad en cualquier pestaña. Se guarda en localStorage para que dos
 * pestañas abiertas compartan el reloj; si el almacenamiento falla, cada pestaña
 * usa el suyo.
 */
let memoryLastActivity = Date.now()

export function markActivity(now = Date.now()): void {
  memoryLastActivity = now
  try {
    localStorage.setItem(STORAGE_KEY, String(now))
  } catch {
    // Sin almacenamiento: alcanza con el valor en memoria.
  }
}

export function lastActivity(): number {
  try {
    const stored = Number(localStorage.getItem(STORAGE_KEY))
    if (stored > 0) return Math.max(stored, memoryLastActivity)
  } catch {
    // Sin almacenamiento: alcanza con el valor en memoria.
  }
  return memoryLastActivity
}

export function isIdle(now = Date.now(), last = lastActivity()): boolean {
  return now - last >= IDLE_LIMIT_MS
}
