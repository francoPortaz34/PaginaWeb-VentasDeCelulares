import { useEffect, useState } from 'react'
import { getJson } from '../api/client'

export interface ExchangeRate {
  source: string
  rate_date: string
  /** Pesos por dólar, como texto decimal para no perder precisión. */
  rate: string
}

export interface LatestRates {
  /** Dólar blue (venta): el que se usa para convertir montos. */
  blue: ExchangeRate
  /** Dólar oficial del BCRA: solo informativo. */
  official: ExchangeRate | null
}

type State = { status: 'loading' } | { status: 'ready'; rates: LatestRates } | { status: 'error' }

// Una sola consulta por carga de página aunque varios componentes la muestren.
let request: Promise<LatestRates> | null = null

function fetchLatest(): Promise<LatestRates> {
  request ??= getJson<LatestRates>('/exchange-rates/latest').catch((error: unknown) => {
    request = null
    throw error
  })
  return request
}

export function useLatestRate(): State {
  const [state, setState] = useState<State>({ status: 'loading' })

  useEffect(() => {
    let active = true
    fetchLatest().then(
      (rates) => active && setState({ status: 'ready', rates }),
      () => active && setState({ status: 'error' }),
    )
    return () => {
      active = false
    }
  }, [])

  return state
}
