/**
 * Últimos datos leídos de la API, para mostrar una pantalla al instante al
 * volver a ella mientras se actualiza por detrás. Vive solo en memoria.
 *
 * Se vacía entero ante cualquier cambio (alta, edición, anulación) y al cerrar
 * sesión: así nunca se muestran datos desactualizados por una acción propia ni
 * datos de otro usuario.
 */

const entries = new Map<string, unknown>()
let generation = 0

export function readCache<T>(key: string): T | undefined {
  return entries.get(key) as T | undefined
}

/** Marca de tiempo de la caché: guardar solo si no se vació desde `since`. */
export function cacheGeneration(): number {
  return generation
}

export function writeCache(key: string, data: unknown, since: number): void {
  // Una respuesta que salió antes de un cambio puede traer datos viejos.
  if (since === generation) entries.set(key, data)
}

export function clearCache(): void {
  entries.clear()
  generation++
}
