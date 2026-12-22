import { useState, type FormEvent } from 'react'
import { Button } from '../components/Button'
import { Field, INPUT_CLASS } from '../components/Field'
import { MoneyField } from '../components/MoneyField'
import { addMonth } from '../account/format'
import { formatIsoDate, parseAmount, todayIso, type Currency } from '../lib/format'
import { registerPayment, setDueDate, setFee, type Business } from './api'

type Panel = 'payment' | 'due' | 'fee'

/** "25000.00" → "25000,00", para editar un monto guardado. */
const toInput = (amount: string | null) => (amount ? amount.replace('.', ',') : '')

/** Registrar un pago, cambiar el vencimiento y la cuota de un comercio. */
export function BillingControls({
  business,
  onChange,
}: {
  business: Business
  onChange: () => void
}) {
  const [open, setOpen] = useState<Panel | null>(null)
  const toggle = (panel: Panel) => setOpen((current) => (current === panel ? null : panel))
  const done = () => {
    setOpen(null)
    onChange()
  }

  return (
    <div className="w-full">
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={() => toggle('payment')}
          aria-expanded={open === 'payment'}
        >
          Registrar pago
        </Button>
        <Button variant="ghost" onClick={() => toggle('due')} aria-expanded={open === 'due'}>
          Vencimiento
        </Button>
        <Button variant="ghost" onClick={() => toggle('fee')} aria-expanded={open === 'fee'}>
          Cuota
        </Button>
      </div>
      {open === 'payment' && <PaymentForm business={business} onDone={done} />}
      {open === 'due' && <DueDateForm business={business} onDone={done} />}
      {open === 'fee' && <FeeForm business={business} onDone={done} />}
    </div>
  )
}

function PaymentForm({ business, onDone }: { business: Business; onDone: () => void }) {
  const [amount, setAmount] = useState(toInput(business.monthly_fee))
  const [currency, setCurrency] = useState<Currency>(business.fee_currency)
  const [paidOn, setPaidOn] = useState(todayIso())
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const parsed = parseAmount(amount)
    if (!parsed) return setError('Ingresá un monto válido')
    setBusy(true)
    setError(null)
    try {
      await registerPayment(business.id, {
        amount: parsed,
        currency,
        paid_on: paidOn,
        note: note.trim() || null,
      })
      onDone()
    } catch {
      setError('No se pudo registrar el pago')
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="border-line mt-4 grid gap-x-4 rounded-xl border p-4 md:grid-cols-2"
    >
      <MoneyField
        label="Monto"
        amount={amount}
        currency={currency}
        error={error ?? undefined}
        onAmount={setAmount}
        onCurrency={setCurrency}
        autoFocus
      />
      <Field label="Fecha de pago">
        {({ id, describedBy }) => (
          <input
            id={id}
            type="date"
            value={paidOn}
            onChange={(e) => setPaidOn(e.target.value)}
            aria-describedby={describedBy}
            required
            className={`${INPUT_CLASS} [color-scheme:dark]`}
          />
        )}
      </Field>
      <Field label="Nota (opcional)">
        {({ id, describedBy }) => (
          <input
            id={id}
            value={note}
            maxLength={200}
            onChange={(e) => setNote(e.target.value)}
            aria-describedby={describedBy}
            placeholder="Transferencia, efectivo…"
            className={INPUT_CLASS}
          />
        )}
      </Field>
      <div className="md:col-span-2">
        <p className="text-fg-muted mb-3 text-sm">
          Paga la cuota que vence el {formatIsoDate(business.next_due_on)}. El próximo vencimiento
          pasa al {formatIsoDate(addMonth(business.next_due_on))}.
        </p>
        <Button type="submit" disabled={busy}>
          {busy ? 'Registrando…' : 'Registrar pago'}
        </Button>
        {business.status === 'suspended' && (
          <p className="text-fg-muted mt-2 text-xs">Al registrar el pago, la cuenta se reactiva.</p>
        )}
      </div>
    </form>
  )
}

function DueDateForm({ business, onDone }: { business: Business; onDone: () => void }) {
  const [date, setDate] = useState(business.next_due_on)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await setDueDate(business.id, date)
      onDone()
    } catch {
      setError('No se pudo guardar el vencimiento')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="border-line mt-4 rounded-xl border p-4 md:max-w-md">
      <Field
        label={business.in_trial ? 'Fin de la prueba gratis' : 'Próximo vencimiento'}
        error={error ?? undefined}
        hint="Para extender la prueba o cambiar el día de cobro. Desde ahí, cada pago lo corre un mes."
      >
        {({ id, describedBy }) => (
          <input
            id={id}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-describedby={describedBy}
            required
            autoFocus
            className={`${INPUT_CLASS} [color-scheme:dark]`}
          />
        )}
      </Field>
      <Button type="submit" disabled={busy || !date}>
        {busy ? 'Guardando…' : 'Guardar vencimiento'}
      </Button>
    </form>
  )
}

function FeeForm({ business, onDone }: { business: Business; onDone: () => void }) {
  const [amount, setAmount] = useState(toInput(business.monthly_fee))
  const [currency, setCurrency] = useState<Currency>(business.fee_currency)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const parsed = amount.trim() ? parseAmount(amount) : null
    if (amount.trim() && !parsed) return setError('Ingresá un monto válido')
    setBusy(true)
    setError(null)
    try {
      await setFee(business.id, parsed, currency)
      onDone()
    } catch {
      setError('No se pudo guardar la cuota')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="border-line mt-4 rounded-xl border p-4 md:max-w-md">
      <MoneyField
        label="Cuota mensual"
        amount={amount}
        currency={currency}
        error={error ?? undefined}
        hint="Vacío: a definir"
        onAmount={setAmount}
        onCurrency={setCurrency}
        autoFocus
      />
      <Button type="submit" disabled={busy}>
        {busy ? 'Guardando…' : 'Guardar cuota'}
      </Button>
    </form>
  )
}
