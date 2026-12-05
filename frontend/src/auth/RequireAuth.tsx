import { LogOut, ShieldAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Button } from '../components/Button'
import { AuthLayout } from './AuthLayout'
import { ACCOUNT_PATH } from '../app/navigation'
import { useAuth, type Me } from './context'

/**
 * Puerta de las pantallas internas: sin sesión, al ingreso; sin negocio, un aviso;
 * el administrador sin negocio, a su panel; el negocio suspendido, solo a "Mi cuenta".
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const auth = useAuth()
  const location = useLocation()

  if (auth.status === 'loading') return <Splash />
  if (auth.status === 'signed-out') return <Navigate to="/ingresar" replace />
  if (auth.status === 'error') {
    return <Blocked title="No se pudo cargar tu cuenta" message="Probá de nuevo en unos minutos." />
  }

  const { me } = auth
  if (me.business?.status === 'suspended' && location.pathname !== ACCOUNT_PATH) {
    return <Navigate to={ACCOUNT_PATH} replace />
  }
  const blocked = blockReason(me)
  if (blocked && !(me.is_admin && location.pathname.startsWith('/admin'))) {
    if (me.is_admin) return <Navigate to="/admin" replace />
    return <Blocked {...blocked} />
  }
  return children
}

function blockReason(me: Me): { title: string; message: string } | null {
  if (!me.business) {
    return {
      title: 'Cuenta sin comercio',
      message: 'Tu usuario todavía no está asociado a un comercio. Contactá al administrador.',
    }
  }
  return null
}

function Blocked({ title, message }: { title: string; message: string }) {
  const { signOut } = useAuth()
  return (
    <AuthLayout title={title}>
      <div className="flex flex-col gap-5">
        <p className="text-fg-muted flex gap-3 text-sm">
          <ShieldAlert className="text-accent size-5 shrink-0" aria-hidden />
          {message}
        </p>
        <Button variant="secondary" onClick={() => signOut()}>
          <LogOut className="size-4" aria-hidden />
          Cerrar sesión
        </Button>
      </div>
    </AuthLayout>
  )
}

function Splash() {
  return (
    <div className="flex min-h-dvh items-center justify-center" aria-label="Cargando">
      <span className="border-accent size-8 animate-spin rounded-full border-2 border-t-transparent" />
    </div>
  )
}
