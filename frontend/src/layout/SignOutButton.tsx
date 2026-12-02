import { LogOut } from 'lucide-react'
import { useAuth } from '../auth/context'

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  const { signOut } = useAuth()

  return (
    <button
      type="button"
      onClick={() => signOut()}
      aria-label="Cerrar sesión"
      className="text-fg-muted hover:bg-surface-raised hover:text-fg flex min-h-11 items-center gap-3 rounded-lg px-4 text-sm font-medium transition-colors"
    >
      <LogOut className="size-5" aria-hidden />
      {!compact && 'Cerrar sesión'}
    </button>
  )
}
