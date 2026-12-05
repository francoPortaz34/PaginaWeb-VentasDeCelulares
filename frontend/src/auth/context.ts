import { createContext, useContext } from 'react'
import type { Billing } from '../account/format'

export interface Me {
  email: string
  name: string
  is_admin: boolean
  business: { name: string; status: 'active' | 'suspended'; billing: Billing } | null
}

export type SignOutReason = 'idle'

interface Base {
  signOut: (reason?: SignOutReason | null) => Promise<void>
  /** Por qué se cerró la última sesión, para avisarlo en la pantalla de ingreso. */
  signOutReason: SignOutReason | null
}

export type AuthState = Base &
  (
    | { status: 'loading' }
    | { status: 'signed-out' }
    | { status: 'error' }
    | { status: 'signed-in'; me: Me }
  )

export const AuthContext = createContext<AuthState | null>(null)

export function useAuth(): AuthState {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return auth
}

/** Usuario de una pantalla protegida (ya se verificó la sesión). */
export function useMe(): Me {
  const auth = useAuth()
  if (auth.status !== 'signed-in') throw new Error('useMe requiere una sesión iniciada')
  return auth.me
}
