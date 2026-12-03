import { useCallback, useEffect, useRef, useState } from 'react'
import { cacheGeneration, readCache, writeCache } from './queryCache'

type Settled<T> = { status: 'ready'; data: T } | { status: 'error'; error: Error }
export type AsyncState<T> = { status: 'loading' } | Settled<T>

/**
 * Ejecuta `load` al montar y cada vez que cambia `key`. Mientras la respuesta no
 * corresponda al `key` actual se considera "cargando", así se descartan respuestas
 * viejas (por ejemplo, al tipear en el buscador).
 *
 * Con `cacheAs` (un nombre único por consulta, por ejemplo 'ventas'), si ya hay
 * datos de una visita anterior se muestran al instante mientras se actualizan.
 * No usarlo en formularios de edición: cargarían valores que pueden haber cambiado.
 */
export function useAsync<T>(load: () => Promise<T>, key: string, cacheAs?: string) {
  const [reloads, setReloads] = useState(0)
  const [result, setResult] = useState<{ key: string; state: Settled<T> } | null>(null)
  const requestKey = `${key}#${reloads}`
  const cacheKey = cacheAs === undefined ? null : `${cacheAs}|${key}`
  // Siempre la última `load`, sin que su identidad dispare nuevas consultas.
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    let active = true
    const since = cacheGeneration()
    loadRef.current().then(
      (data) => {
        // Aunque ya no se muestre, sirve para la próxima visita.
        if (cacheKey !== null) writeCache(cacheKey, data, since)
        if (active) setResult({ key: requestKey, state: { status: 'ready', data } })
      },
      (error: Error) => active && setResult({ key: requestKey, state: { status: 'error', error } }),
    )
    return () => {
      active = false
    }
  }, [requestKey, cacheKey])

  const cached = cacheKey === null ? undefined : readCache<T>(cacheKey)
  const state: AsyncState<T> =
    result?.key === requestKey
      ? result.state
      : cached !== undefined
        ? { status: 'ready', data: cached }
        : { status: 'loading' }
  const reload = useCallback(() => setReloads((n) => n + 1), [])
  return { state, reload }
}
