export interface CurrentUser {
  name: string
}

/**
 * Usuario autenticado. Por ahora devuelve un valor fijo; se reemplaza por la
 * sesión de Supabase Auth cuando se implemente el ingreso.
 */
export function useCurrentUser(): CurrentUser {
  return { name: 'Usuario' }
}
