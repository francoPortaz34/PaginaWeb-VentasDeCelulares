import { getJson } from '../api/client'
import type { Currency } from '../lib/format'
import type { BalanceDay } from './balance'
import type { DateRange } from './period'

export function getBalance({ since, until }: DateRange, currency: Currency) {
  const params = new URLSearchParams({ since, until, currency })
  return getJson<BalanceDay[]>(`/profits/balance?${params}`)
}
