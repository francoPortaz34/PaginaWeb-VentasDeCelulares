import { describe, expect, it } from 'vitest'
import { imeiGroups, isValidImei } from './imei'

describe('isValidImei', () => {
  it.each(['356938035643809', '353918104588765', '862470063015780'])('acepta %s', (imei) => {
    expect(isValidImei(imei)).toBe(true)
  })

  it.each([
    ['356938035643808', 'dígito verificador incorrecto'],
    ['35693803564380', '14 dígitos'],
    ['3569380356438090', '16 dígitos'],
    ['35693803564380a', 'letras'],
  ])('rechaza %s (%s)', (imei) => {
    expect(isValidImei(imei)).toBe(false)
  })
})

describe('imeiGroups', () => {
  it('parte el IMEI en bloques de 2-6-6-1', () => {
    expect(imeiGroups('352098123456789')).toEqual(['35', '209812', '345678', '9'])
  })

  it('deja entero lo que no tiene 15 dígitos', () => {
    expect(imeiGroups('12345')).toEqual(['12345'])
  })
})
