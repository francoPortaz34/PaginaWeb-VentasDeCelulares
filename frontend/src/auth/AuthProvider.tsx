import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getJson } from '../api/client'
import { AuthContext, type AuthState, type Me, type SignOutReason } from './context'
import { clearCache } from '../lib/queryCache'
import { isIdle, markActivity } from './idle'
import { supabase } from './supabase'

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const
const IDLE_CHECK_MS = 30_000

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [me, setMe] = useState<Me | null>(null)
  const [meError, setMeError] = useState(false)
  const [signOutReason, setSignOutReason] = useState<SignOutReason | null>(null)

  const signOut = useCallback(async (reason: SignOutReason | null = null) => {
    setSignOutReason(reason)
    await supabase.auth.signOut()
  }, [])

  // Sesión de Supabase: la inicial y sus cambios (ingreso, salida, renovación).
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      // Una sesión guardada de hace más de 30 minutos sin uso no se reabre.
      if (data.session && isIdle()) {
        void signOut('idle')
        setSession(null)
      } else {
        setSession(data.session)
      }
    })
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      if (next) markActivity()
      // Al salir no debe quedar nada del usuario anterior.
      else clearCache()
      setSession(next)
    })
    return () => data.subscription.unsubscribe()
  }, [signOut])

  // Datos del usuario para el saludo, el negocio y los permisos.
  const userId = session?.user.id
  useEffect(() => {
    if (!userId) return
    let active = true
    getJson<Me>('/me').then(
      (data) => {
        if (!active) return
        setMe(data)
        setMeError(false)
      },
      () => active && setMeError(true),
    )
    return () => {
      active = false
    }
  }, [userId])

  // Cierre por inactividad: cualquier interacción renueva el plazo.
  useEffect(() => {
    if (!userId) return
    const onActivity = () => markActivity()
    ACTIVITY_EVENTS.forEach((e) => window.addEventListener(e, onActivity, { passive: true }))
    const timer = setInterval(() => isIdle() && void signOut('idle'), IDLE_CHECK_MS)
    return () => {
      ACTIVITY_EVENTS.forEach((e) => window.removeEventListener(e, onActivity))
      clearInterval(timer)
    }
  }, [userId, signOut])

  const value = useMemo<AuthState>(() => {
    if (session === undefined) return { status: 'loading', signOut, signOutReason }
    if (!session) return { status: 'signed-out', signOut, signOutReason }
    if (meError) return { status: 'error', signOut, signOutReason }
    // `me` de un usuario anterior no sirve: se espera el del usuario actual.
    if (!me || me.email !== session.user.email) return { status: 'loading', signOut, signOutReason }
    return { status: 'signed-in', me, signOut, signOutReason }
  }, [session, me, meError, signOut, signOutReason])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
