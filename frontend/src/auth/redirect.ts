export const SET_PASSWORD_PATH = '/definir-clave'

/**
 * Los enlaces de invitación y de recuperación de Supabase pueden volver a
 * cualquier ruta (por ejemplo, la página principal si la invitación se envió
 * desde el panel de Supabase). Devuelve la ruta a la que hay que llevarlos para
 * definir la contraseña, o null si no corresponde.
 */
export function passwordLinkRedirect(pathname: string, hash: string): string | null {
  const type = new URLSearchParams(hash.replace(/^#/, '')).get('type')
  if ((type === 'invite' || type === 'recovery') && pathname !== SET_PASSWORD_PATH) {
    return `${SET_PASSWORD_PATH}${hash}`
  }
  return null
}
