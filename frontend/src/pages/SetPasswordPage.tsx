import { KeyRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { AuthLayout } from '../auth/AuthLayout'
import { useAuth } from '../auth/context'
import { passwordError } from '../auth/password'
import { supabase } from '../auth/supabase'
import { Button } from '../components/Button'
import { Field, INPUT_CLASS } from '../components/Field'

/**
 * Destino de los enlaces de invitación y de recuperación: Supabase abre la sesión
 * con el token del enlace y acá el usuario define su contraseña.
 */
export function SetPasswordPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (auth.status === 'loading') return <AuthLayout title="Definir contraseña">…</AuthLayout>

  if (auth.status === 'signed-out') {
    return (
      <AuthLayout title="Enlace vencido">
        <p className="text-fg-muted text-sm">
          El enlace ya se usó o venció. Pedí uno nuevo desde “Olvidé mi contraseña”.
        </p>
        <Link
          to="/recuperar"
          className="text-accent hover:text-accent-hover mt-5 block text-center text-sm font-medium"
        >
          Pedir un enlace nuevo
        </Link>
      </AuthLayout>
    )
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const problem = passwordError(password, confirmation)
    if (problem) {
      setError(problem)
      return
    }
    setBusy(true)
    const { error } = await supabase.auth.updateUser({ password })
    setBusy(false)
    if (error) setError('No se pudo guardar la contraseña. Probá con otra.')
    else navigate('/', { replace: true })
  }

  return (
    <AuthLayout
      title="Definí tu contraseña"
      description="La vas a usar junto con tu correo para ingresar."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <Field label="Contraseña nueva" hint="Al menos 8 caracteres, con letras y números">
          {({ id, describedBy }) => (
            <input
              id={id}
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-describedby={describedBy}
              autoComplete="new-password"
              autoFocus
              className={INPUT_CLASS}
            />
          )}
        </Field>
        <Field label="Repetí la contraseña" error={error}>
          {({ id, describedBy }) => (
            <input
              id={id}
              type="password"
              value={confirmation}
              onChange={(e) => setConfirmation(e.target.value)}
              aria-invalid={!!error}
              aria-describedby={describedBy}
              autoComplete="new-password"
              className={INPUT_CLASS}
            />
          )}
        </Field>
        <Button type="submit" disabled={busy || !password || !confirmation}>
          <KeyRound className="size-4" aria-hidden />
          {busy ? 'Guardando…' : 'Guardar y entrar'}
        </Button>
      </form>
    </AuthLayout>
  )
}
