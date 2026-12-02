import { useCallback, useEffect, useRef, useState } from 'react'

type Settled<T> = { status: 'ready'; data: T } | { status: 'error'; error: Error }
export type AsyncState<T> = { status: 'loading' } | Settled<T>

/**
 * Ejecuta `load` al montar y cada vez que cambia `key`. Mientras la respuesta no
 * corresponda al `key` actual se considera "cargando", así se descartan respuestas
 * viejas (por ejemplo, al tipear en el buscador).
 */
export function useAsync<T>(load: () => Promise<T>, key: string) {
  const [reloads, setReloads] = useState(0)
  const [result, setResult] = useState<{ key: string; state: Settled<T> } | null>(null)
  const requestKey = `${key}#${reloads}`
  // Siempre la última `load`, sin que su identidad dispare nuevas consultas.
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    let active = true
    loadRef.current().then(
      (data) => active && setResult({ key: requestKey, state: { status: 'ready', data } }),
      (error: Error) => active && setResult({ key: requestKey, state: { status: 'error', error } }),
    )
    return () => {
      active = false
    }
  }, [requestKey])

  const state: AsyncState<T> = result?.key === requestKey ? result.state : { status: 'loading' }
  const reload = useCallback(() => setReloads((n) => n + 1), [])
  return { state, reload }
}
