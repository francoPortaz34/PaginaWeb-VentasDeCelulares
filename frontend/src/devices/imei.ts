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

export const ENACOM_IMEI_URL = 'https://imei.enacom.gob.ar/'
