import { describe, expect, it } from 'vitest'
import { IDLE_LIMIT_MS, isIdle } from './idle'
import { passwordError } from './password'
import { passwordLinkRedirect } from './redirect'

describe('passwordError', () => {
  it('acepta letras y números de 8 o más caracteres', () => {
    expect(passwordError('celular2026', 'celular2026')).toBeNull()
  })

  it.each([
    ['abc123', 'abc123', /al menos 8/],
    ['solamenteletras', 'solamenteletras', /letras y números/],
    ['1234567890', '1234567890', /letras y números/],
    ['celular2026', 'celular2027', /no coinciden/],
  ])('rechaza "%s"', (password, confirmation, message) => {
    expect(passwordError(password, confirmation)).toMatch(message)
  })
})

describe('isIdle', () => {
  it('cierra la sesión a los 30 minutos sin actividad', () => {
    const now = 1_000_000_000
    expect(isIdle(now, now - IDLE_LIMIT_MS + 1)).toBe(false)
    expect(isIdle(now, now - IDLE_LIMIT_MS)).toBe(true)
  })
})

describe('passwordLinkRedirect', () => {
  const hash = '#access_token=abc&type=invite'

  it('lleva los enlaces de invitación y recuperación a definir la contraseña', () => {
    expect(passwordLinkRedirect('/', hash)).toBe(`/definir-clave${hash}`)
    expect(passwordLinkRedirect('/stock', '#type=recovery')).toBe('/definir-clave#type=recovery')
  })

  it('no hace nada en otros casos', () => {
    expect(passwordLinkRedirect('/definir-clave', hash)).toBeNull()
    expect(passwordLinkRedirect('/', '#access_token=abc&type=magiclink')).toBeNull()
    expect(passwordLinkRedirect('/', '')).toBeNull()
  })
})
