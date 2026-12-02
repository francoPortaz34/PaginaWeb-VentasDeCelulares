export const MIN_PASSWORD_LENGTH = 8

/** Error para mostrar, o null si la contraseña es aceptable. */
export function passwordError(password: string, confirmation: string): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`
  }
  if (!/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
    return 'La contraseña debe combinar letras y números'
  }
  if (password !== confirmation) return 'Las contraseñas no coinciden'
  return null
}
