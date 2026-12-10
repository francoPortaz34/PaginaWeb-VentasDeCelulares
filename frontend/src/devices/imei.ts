export const IMEI_LENGTH = 15

/** 15 dígitos con dígito verificador válido (algoritmo de Luhn). Igual que en la API. */
export function isValidImei(value: string): boolean {
  if (!/^\d{15}$/.test(value)) return false

  let total = 0
  for (let i = 0; i < value.length; i++) {
    let digit = Number(value[value.length - 1 - i])
    if (i % 2 === 1) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    total += digit
  }
  return total % 10 === 0
}

/**
 * IMEI en bloques de 2-6-6-1, como figura en la caja: ["35", "209812", "345678", "9"].
 * El último es el dígito verificador. Si no tiene 15 dígitos, queda entero.
 */
export function imeiGroups(imei: string): string[] {
  if (!/^\d{15}$/.test(imei)) return [imei]
  return [imei.slice(0, 2), imei.slice(2, 8), imei.slice(8, 14), imei.slice(14)]
}

/**
 * IMEI leído de un código de barras o QR, o null si el código no es un IMEI.
 * La etiqueta de la caja trae varios códigos (número de serie, EID, IMEI, UPC):
 * solo vale un número de 15 dígitos con dígito verificador correcto, aunque venga
 * con texto alrededor ("IMEI 356938035643809").
 */
export function imeiFromBarcode(text: string): string | null {
  const candidates = text.match(/(?<!\d)\d{15}(?!\d)/g) ?? []
  return candidates.find(isValidImei) ?? null
}

export const ENACOM_IMEI_URL = 'https://imei.enacom.gob.ar/'
