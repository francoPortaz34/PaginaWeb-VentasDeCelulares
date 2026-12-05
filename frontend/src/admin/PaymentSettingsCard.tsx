import { Save } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import type { PaymentSettings } from '../account/api'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Field, INPUT_CLASS } from '../components/Field'
import { useAsync } from '../lib/useAsync'
import { getPaymentSettings, savePaymentSettings } from './api'

const EMPTY: Record<keyof PaymentSettings, string> = {
  alias: '',
  cbu: '',
  holder: '',
  whatsapp: '',
}

const FIELDS: { key: keyof PaymentSettings; label: string; hint: string; numeric?: boolean }[] = [
  { key: 'alias', label: 'Alias', hint: 'De 6 a 20 caracteres: letras, números, puntos o guiones' },
  { key: 'cbu', label: 'CBU o CVU', hint: '22 dígitos', numeric: true },
  { key: 'holder', label: 'Titular', hint: 'Como figura en la cuenta' },
  {
    key: 'whatsapp',
    label: 'WhatsApp para comprobantes',
    hint: 'Con código de país, sin + ni espacios: 5491112345678',
    numeric: true,
  },
]

/** Datos para cobrar que ven todos los comercios en "Mi cuenta". */
export function PaymentSettingsCard() {
  const { state } = useAsync(getPaymentSettings, 'payment-settings')

  return (
    <Card className="mt-6">
      <h2 className="font-semibold">Datos para cobrar</h2>
      <p className="text-fg-muted mt-1 mb-5 text-sm">
        Los ven los comercios en "Mi cuenta" para pagarte la suscripción.
      </p>
      {state.status === 'loading' && (
        <div className="bg-surface-raised h-40 animate-pulse rounded-xl" />
      )}
      {state.status === 'error' && (
        <p className="text-danger text-sm">No se pudieron cargar los datos.</p>
      )}
      {state.status === 'ready' && <PaymentSettingsForm initial={state.data} />}
    </Card>
  )
}

function PaymentSettingsForm({ initial }: { initial: PaymentSettings }) {
  const [values, setValues] = useState(() => ({
    alias: initial.alias ?? EMPTY.alias,
    cbu: initial.cbu ?? EMPTY.cbu,
    holder: initial.holder ?? EMPTY.holder,
    whatsapp: initial.whatsapp ?? EMPTY.whatsapp,
  }))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setMessage(null)
    try {
      const trimmed = (value: string) => value.trim() || null
      await savePaymentSettings({
        alias: trimmed(values.alias),
        cbu: trimmed(values.cbu),
        holder: trimmed(values.holder),
        whatsapp: trimmed(values.whatsapp),
      })
      setMessage({ ok: true, text: 'Datos guardados.' })
    } catch {
      setMessage({ ok: false, text: 'Revisá los datos: alguno no tiene el formato correcto.' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-x-4 md:grid-cols-2">
      {FIELDS.map(({ key, label, hint, numeric }) => (
        <Field key={key} label={label} hint={hint}>
          {({ id, describedBy }) => (
            <input
              id={id}
              value={values[key]}
              onChange={(e) => setValues((current) => ({ ...current, [key]: e.target.value }))}
              aria-describedby={describedBy}
              inputMode={numeric ? 'numeric' : undefined}
              autoComplete="off"
              className={INPUT_CLASS}
            />
          )}
        </Field>
      ))}
      <div className="flex flex-col gap-3 md:col-span-2 md:flex-row md:items-center">
        <Button type="submit" disabled={busy}>
          <Save className="size-4" aria-hidden />
          {busy ? 'Guardando…' : 'Guardar'}
        </Button>
        {message && (
          <p role="status" className={`text-sm ${message.ok ? 'text-success' : 'text-danger'}`}>
            {message.text}
          </p>
        )}
      </div>
    </form>
  )
}
