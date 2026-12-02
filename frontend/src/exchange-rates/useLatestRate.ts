import { useEffect, useState } from 'react'
import { getJson } from '../api/client'

export interface ExchangeRate {
  source: string
  rate_date: string
  /** Pesos por dólar, como texto decimal para no perder precisión. */
  rate: string
}

type State = { status: 'loading' } | { status: 'ready'; rate: ExchangeRate } | { status: 'error' }

// Una sola consulta por carga de página aunque varios componentes la muestren.
let request: Promise<ExchangeRate> | null = null

function fetchLatest(): Promise<ExchangeRate> {
  request ??= getJson<ExchangeRate>('/exchange-rates/latest').catch((error: unknown) => {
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
      (rate) => active && setState({ status: 'ready', rate }),
      () => active && setState({ status: 'error' }),
    )
    return () => {
      active = false
    }
  }, [])

  return state
}
