import { createClient } from '@supabase/supabase-js'
import { passwordLinkRedirect } from './redirect'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !key) {
  throw new Error(
    'Faltan VITE_SUPABASE_URL o VITE_SUPABASE_PUBLISHABLE_KEY (ver frontend/.env.example)',
  )
}

// Antes de crear el cliente (que lee la sesión del enlace) y el router.
const redirect = passwordLinkRedirect(window.location.pathname, window.location.hash)
if (redirect) window.history.replaceState(null, '', redirect)

/**
 * Cliente de Supabase Auth. Solo se usa para la sesión (ingresar, recuperar y
 * definir la contraseña): los datos se piden siempre a nuestra API.
 */
export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
})

/** Token de la sesión actual para enviar a la API, o null si no hay sesión. */
export async function accessToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}
