import { LogIn } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router'
import { AuthLayout } from '../auth/AuthLayout'
import { useAuth } from '../auth/context'
import { supabase } from '../auth/supabase'
import { Button } from '../components/Button'
import { Field, INPUT_CLASS } from '../components/Field'

export function LoginPage() {
  const auth = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)

  if (auth.status === 'signed-in') return <Navigate to="/" replace />

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    // Mensaje genérico: no revela si el correo existe.
    if (error) {
      setError('Correo o contraseña incorrectos')
      shake(formRef.current)
    }
  }

  return (
    <AuthLayout title="Ingresar" description="Gestión de stock, ventas y ganancias." showcase>
      {auth.signOutReason === 'idle' && (
        <p className="border-accent/30 bg-accent/5 text-fg-muted mb-5 rounded-xl border px-4 py-3 text-sm">
          Tu sesión se cerró por inactividad. Ingresá de nuevo para continuar.
        </p>
      )}
      <form ref={formRef} onSubmit={handleSubmit} className="flex flex-col gap-2">
        <Field label="Correo">
          {({ id, describedBy }) => (
            <input
              id={id}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-describedby={describedBy}
              autoComplete="email"
              inputMode="email"
              required
              autoFocus
              className={INPUT_CLASS}
            />
          )}
        </Field>
        <Field label="Contraseña" error={error}>
          {({ id, describedBy }) => (
            <input
              id={id}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={!!error}
              aria-describedby={describedBy}
              autoComplete="current-password"
              required
              className={INPUT_CLASS}
            />
          )}
        </Field>
        <Button type="submit" disabled={busy || !email || !password} className="shine mt-2">
          <LogIn className="size-4" aria-hidden />
          {busy ? 'Ingresando…' : 'Ingresar'}
        </Button>
      </form>
      <Link
        to="/recuperar"
        className="text-accent hover:text-accent-hover mt-5 block text-center text-sm font-medium"
      >
        Olvidé mi contraseña
      </Link>
      <Link to="/privacidad" className="text-fg-muted hover:text-fg mt-3 block text-center text-xs">
        Política de privacidad
      </Link>
    </AuthLayout>
  )
}

/** Sacude el formulario cuando el ingreso falla (salvo con "reducir movimiento"). */
function shake(element: HTMLElement | null) {
  if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  element.animate(
    [0, -8, 8, -6, 6, -3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
    { duration: 450, easing: 'ease-out' },
  )
}
