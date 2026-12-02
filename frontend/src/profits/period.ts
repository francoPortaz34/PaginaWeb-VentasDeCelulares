import { formatIsoDate } from '../lib/format'

/**
 * Períodos de Ganancias: un día, una semana (lunes a domingo) o un mes, a partir
 * de una fecha ancla AAAA-MM-DD. Se calcula en UTC para no depender de la zona
 * horaria del navegador.
 */

export type PeriodKind = 'day' | 'week' | 'month'

export interface Period {
  kind: PeriodKind
  /** Cualquier fecha dentro del período (AAAA-MM-DD). */
  anchor: string
}

export interface DateRange {
  since: string
  until: string
}

const DAY_MS = 86_400_000

function parse(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

function toIso(date: Date): string {
  return date.toISOString().slice(0, 10)
}

function addDays(iso: string, days: number): string {
  return toIso(new Date(parse(iso).getTime() + days * DAY_MS))
}

export function periodRange({ kind, anchor }: Period): DateRange {
  const date = parse(anchor)
  if (kind === 'day') return { since: anchor, until: anchor }
  if (kind === 'week') {
    const fromMonday = (date.getUTCDay() + 6) % 7
    const since = addDays(anchor, -fromMonday)
    return { since, until: addDays(since, 6) }
  }
  const year = date.getUTCFullYear()
  const month = date.getUTCMonth()
  return {
    since: toIso(new Date(Date.UTC(year, month, 1))),
    until: toIso(new Date(Date.UTC(year, month + 1, 0))),
  }
}

/** Período anterior (-1) o siguiente (+1). */
export function shiftPeriod({ kind, anchor }: Period, step: -1 | 1): Period {
  if (kind === 'day') return { kind, anchor: addDays(anchor, step) }
  if (kind === 'week') return { kind, anchor: addDays(anchor, 7 * step) }
  const date = parse(anchor)
  return {
    kind,
    anchor: toIso(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + step, 1))),
  }
}

const dayFormat = new Intl.DateTimeFormat('es-AR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
const monthFormat = new Intl.DateTimeFormat('es-AR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** "Miércoles, 2 de diciembre de 2026", "30/11 al 06/12" o "Diciembre de 2026". */
export function periodLabel(period: Period): string {
  const { since, until } = periodRange(period)
  if (period.kind === 'day') return capitalize(dayFormat.format(parse(since)))
  if (period.kind === 'week') {
    const dayMonth = (iso: string) => formatIsoDate(iso).slice(0, 5)
    return `${dayMonth(since)} al ${dayMonth(until)}`
  }
  return capitalize(monthFormat.format(parse(since)))
}
