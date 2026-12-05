import { useState, type FormEvent } from 'react'
import { Button } from '../components/Button'
import { Field, INPUT_CLASS } from '../components/Field'
import { MoneyField } from '../components/MoneyField'
import { parseAmount, todayIso, type Currency } from '../lib/format'
import { registerPayment, setFee, type Business } from './api'

type Panel = 'payment' | 'fee'

/** "25000.00" → "25000,00", para editar un monto guardado. */
const toInput = (amount: string | null) => (amount ? amount.replace('.', ',') : '')

/** Registrar un pago y cambiar la cuota de un comercio. */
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
        <Button variant="ghost" onClick={() => toggle('fee')} aria-expanded={open === 'fee'}>
          Cuota
        </Button>
      </div>
      {open === 'payment' && <PaymentForm business={business} onDone={done} />}
      {open === 'fee' && <FeeForm business={business} onDone={done} />}
    </div>
  )
}

function PaymentForm({ business, onDone }: { business: Business; onDone: () => void }) {
  const [amount, setAmount] = useState(toInput(business.monthly_fee))
  const [currency, setCurrency] = useState<Currency>(business.fee_currency)
  const [month, setMonth] = useState(business.billing.next_month.slice(0, 7))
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
        month: `${month}-01`,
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
      <Field label="Mes que paga">
        {({ id, describedBy }) => (
          <input
            id={id}
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            aria-describedby={describedBy}
            required
            className={`${INPUT_CLASS} [color-scheme:dark]`}
          />
        )}
      </Field>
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
        <Button type="submit" disabled={busy || !month}>
          {busy ? 'Registrando…' : 'Registrar pago'}
        </Button>
        {business.status === 'suspended' && (
          <p className="text-fg-muted mt-2 text-xs">Al registrar el pago, la cuenta se reactiva.</p>
        )}
      </div>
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
