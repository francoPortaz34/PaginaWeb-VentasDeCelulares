export type Currency = 'ARS' | 'USD'

const formatters: Record<Currency, Intl.NumberFormat> = {
  ARS: new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }),
  USD: new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'USD' }),
}

/** Monto con su moneda en formato argentino: "$ 1.617,00" o "US$ 550,00". */
export function formatMoney(amount: number | string, currency: Currency): string {
  return formatters[currency].format(Number(amount))
}

export function formatArs(amount: number): string {
  return formatMoney(amount, 'ARS')
}

/** Fecha ISO (AAAA-MM-DD) a DD/MM/AAAA, sin pasar por zonas horarias. */
export function formatIsoDate(iso: string): string {
  const [year, month, day] = iso.split('-')
  return `${day}/${month}/${year}`
}

/** Fecha de hoy como AAAA-MM-DD, en la hora local. */
export function todayIso(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

// Formato argentino: puntos de miles opcionales y coma decimal (1.234,56).
const ARGENTINE_AMOUNT = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?$/
// Punto decimal (1234.56), habitual al tipear en el teclado numérico.
const DOT_DECIMAL_AMOUNT = /^(\d+)\.(\d{1,2})$/

/** Convierte lo que escribe el usuario a "1234.50" para la API. null si no es válido. */
export function parseAmount(input: string): string | null {
  const text = input.replace(/\s/g, '')
  const match = ARGENTINE_AMOUNT.exec(text) ?? DOT_DECIMAL_AMOUNT.exec(text)
  if (!match) return null

  const [, integer, decimals = ''] = match
  return `${Number(integer.replace(/\./g, ''))}.${decimals.padEnd(2, '0')}`
}
