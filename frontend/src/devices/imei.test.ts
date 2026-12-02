import { describe, expect, it } from 'vitest'
import { isValidImei } from './imei'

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
