import { ArrowLeft, Mail } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { AuthLayout } from '../auth/AuthLayout'
import { supabase } from '../auth/supabase'
import { Button } from '../components/Button'
import { Field, INPUT_CLASS } from '../components/Field'

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/definir-clave`,
    })
    // Siempre el mismo mensaje: no revela si el correo tiene una cuenta.
    setBusy(false)
    setSent(true)
  }

  return (
    <AuthLayout
      title="Recuperar contraseña"
      description="Te enviamos un enlace para definir una contraseña nueva."
    >
      {sent ? (
        <p className="text-fg-muted text-sm">
          Si <span className="text-fg">{email.trim()}</span> tiene una cuenta, en unos minutos vas a
          recibir el correo. Revisá también la carpeta de spam.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-2">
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
          <Button type="submit" disabled={busy || !email.trim()}>
            <Mail className="size-4" aria-hidden />
            {busy ? 'Enviando…' : 'Enviar enlace'}
          </Button>
        </form>
      )}
      <Link
        to="/ingresar"
        className="text-fg-muted hover:text-fg mt-5 flex items-center justify-center gap-2 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Volver a ingresar
      </Link>
    </AuthLayout>
  )
}
