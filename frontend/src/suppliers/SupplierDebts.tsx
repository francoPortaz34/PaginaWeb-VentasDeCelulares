import { Check, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Field, INPUT_CLASS } from '../components/Field'
import { formatIsoDate, formatMoney, todayIso } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { addDebt, listDebts, payDebt, updateDebt, voidDebt, type Debt, type DebtInput } from './api'
import { DebtFields } from './DebtFields'
import {
  emptyDebtValues,
  toDebtInput,
  validateDebt,
  valuesFromDebt,
  type DebtErrors,
  type DebtFormValues,
} from './form'

const errorText = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback

interface SupplierDebtsProps {
  supplierId: string
  /** Avisa que cambió lo pendiente, para actualizar los totales del proveedor. */
  onChange: () => void
}

/** Deudas del proveedor: las pendientes con sus acciones y, abajo, las ya pagadas. */
export function SupplierDebts({ supplierId, onChange }: SupplierDebtsProps) {
  const { state, reload } = useAsync(() => listDebts(supplierId), supplierId)
  const [adding, setAdding] = useState(false)
  const refresh = () => {
    reload()
    onChange()
  }

  const debts = state.status === 'ready' ? state.data : []
  const pending = debts.filter((debt) => !debt.paid_on)
  const paid = debts.filter((debt) => debt.paid_on)

  return (
    <section className="mb-8 max-w-xl">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Deudas pendientes</h2>
        {!adding && (
          <Button variant="secondary" onClick={() => setAdding(true)}>
            <Plus className="size-4" aria-hidden />
            Agregar deuda
          </Button>
        )}
      </div>

      {adding && (
        <DebtForm
          title="Nueva deuda"
          initialValues={emptyDebtValues()}
          submitLabel="Guardar deuda"
          onCancel={() => setAdding(false)}
          onSubmit={async (data) => {
            await addDebt(supplierId, data)
            setAdding(false)
            refresh()
          }}
        />
      )}

      {state.status === 'loading' && <div className="bg-surface h-24 animate-pulse rounded-2xl" />}
      {state.status === 'error' && (
        <p className="text-danger text-sm">No se pudieron cargar las deudas.</p>
      )}
      {state.status === 'ready' && pending.length === 0 && !adding && (
        <p className="text-fg-muted text-sm">No le debés nada a este proveedor.</p>
      )}

      <ul className="flex flex-col gap-3">
        {pending.map((debt) => (
          <li key={debt.id}>
            <PendingDebt debt={debt} onChange={refresh} />
          </li>
        ))}
      </ul>

      {paid.length > 0 && (
        <>
          <h2 className="mt-8 mb-3 text-lg font-semibold">Pagadas</h2>
          <ul className="border-line divide-line divide-y overflow-hidden rounded-2xl border">
            {paid.map((debt) => (
              <li
                key={debt.id}
                className="bg-surface flex items-center justify-between gap-4 px-5 py-4"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{debt.detail ?? 'Deuda'}</p>
                  <p className="text-fg-muted text-sm">
                    Pagada el {formatIsoDate(debt.paid_on!)}
                    {debt.expense_id ? (
                      <>
                        {' · '}
                        <Link to={`/gastos/${debt.expense_id}`} className="text-accent">
                          Ver gasto
                        </Link>
                      </>
                    ) : (
                      ' · Sin gasto registrado'
                    )}
                  </p>
                </div>
                <span className="text-fg-muted shrink-0 font-semibold tabular-nums">
                  {formatMoney(debt.amount, debt.currency)}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

type Mode = 'view' | 'edit' | 'pay' | 'void'

function PendingDebt({ debt, onChange }: { debt: Debt; onChange: () => void }) {
  const [mode, setMode] = useState<Mode>('view')

  if (mode === 'edit') {
    return (
      <DebtForm
        title="Editar deuda"
        initialValues={valuesFromDebt(debt)}
        submitLabel="Guardar cambios"
        onCancel={() => setMode('view')}
        onSubmit={async (data) => {
          await updateDebt(debt, data)
          onChange()
          setMode('view')
        }}
      />
    )
  }

  return (
    <Card className="p-4 md:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-accent text-xl font-semibold tabular-nums">
            {formatMoney(debt.amount, debt.currency)}
          </p>
          <p className="text-fg-muted text-sm">
            {debt.detail ? `${debt.detail} · ` : ''}
            {formatIsoDate(debt.incurred_on)}
          </p>
        </div>
        {mode === 'view' && (
          <div className="flex shrink-0 gap-1">
            <Button variant="ghost" aria-label="Editar deuda" onClick={() => setMode('edit')}>
              <Pencil className="size-4" aria-hidden />
            </Button>
            <Button variant="ghost" aria-label="Quitar deuda" onClick={() => setMode('void')}>
              <Trash2 className="size-4" aria-hidden />
            </Button>
          </div>
        )}
      </div>

      {mode === 'view' && (
        <Button onClick={() => setMode('pay')} className="mt-4 w-full">
          <Check className="size-4" aria-hidden />
          Marcar como pagada
        </Button>
      )}
      {mode === 'pay' && <PayDebt debt={debt} onCancel={() => setMode('view')} onPaid={onChange} />}
      {mode === 'void' && (
        <VoidDebt debt={debt} onCancel={() => setMode('view')} onVoided={onChange} />
      )}
    </Card>
  )
}

interface ActionProps {
  debt: Debt
  onCancel: () => void
}

function PayDebt({ debt, onCancel, onPaid }: ActionProps & { onPaid: () => void }) {
  const [paidOn, setPaidOn] = useState(todayIso())
  const [registerExpense, setRegisterExpense] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const confirm = async () => {
    if (!paidOn) {
      setError('Ingresá la fecha de pago')
      return
    }
    setBusy(true)
    setError(null)
    try {
      await payDebt(debt, paidOn, registerExpense)
      onPaid()
    } catch (e) {
      setError(errorText(e, 'No se pudo registrar el pago'))
      setBusy(false)
    }
  }

  return (
    <div className="border-line mt-4 flex flex-col gap-2 border-t pt-4">
      <Field label="Fecha de pago" error={error}>
        {({ id, describedBy }) => (
          <input
            id={id}
            type="date"
            value={paidOn}
            onChange={(e) => setPaidOn(e.target.value)}
            aria-describedby={describedBy}
            className={`${INPUT_CLASS} [color-scheme:dark]`}
          />
        )}
      </Field>

      <label className="border-line flex cursor-pointer items-start gap-3 rounded-xl border p-4">
        <input
          type="checkbox"
          checked={registerExpense}
          onChange={(e) => setRegisterExpense(e.target.checked)}
          className="accent-accent mt-0.5 size-5 shrink-0"
        />
        <span>
          <span className="block text-sm font-medium">Registrar el pago como gasto</span>
          <span className="text-fg-muted block text-xs">
            Se descuenta de las ganancias. Destildalo si la deuda es por equipos que cargaste en
            Stock con su costo: ese costo ya se descuenta al venderlos.
          </span>
        </span>
      </label>

      <div className="mt-2 flex gap-3">
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button onClick={confirm} disabled={busy} className="flex-1">
          {busy ? 'Guardando…' : 'Confirmar pago'}
        </Button>
      </div>
    </div>
  )
}

function VoidDebt({ debt, onCancel, onVoided }: ActionProps & { onVoided: () => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await voidDebt(debt)
      onVoided()
    } catch (e) {
      setError(errorText(e, 'No se pudo quitar la deuda'))
      setBusy(false)
    }
  }

  return (
    <div className="border-line mt-4 border-t pt-4">
      <p className="text-sm">¿Quitar esta deuda? Usalo si la cargaste por error.</p>
      <p className="text-fg-muted mb-4 text-xs">Para saldarla, marcala como pagada.</p>
      {error && (
        <p role="alert" className="text-danger mb-3 text-sm">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          Cancelar
        </Button>
        <Button variant="danger" onClick={confirm} disabled={busy}>
          {busy ? 'Quitando…' : 'Quitar deuda'}
        </Button>
      </div>
    </div>
  )
}

interface DebtFormProps {
  title: string
  initialValues: DebtFormValues
  submitLabel: string
  onSubmit: (data: DebtInput) => Promise<void>
  onCancel: () => void
}

function DebtForm({ title, initialValues, submitLabel, onSubmit, onCancel }: DebtFormProps) {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState<DebtErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const set = <K extends keyof DebtFormValues>(field: K, value: DebtFormValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const found = validateDebt(values)
    setErrors(found)
    if (Object.keys(found).length || submitting) return

    setSubmitting(true)
    setFormError(null)
    try {
      await onSubmit(toDebtInput(values))
    } catch (error) {
      setSubmitting(false)
      setFormError(errorText(error, 'No se pudo guardar la deuda'))
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mb-3">
      <Card className="flex flex-col gap-2">
        <h3 className="mb-2 font-semibold">{title}</h3>
        <DebtFields values={values} errors={errors} onChange={set} autoFocus />
        {formError && (
          <p role="alert" className="text-danger text-sm">
            {formError}
          </p>
        )}
        <div className="mt-2 flex gap-3">
          <Button variant="ghost" onClick={onCancel} disabled={submitting}>
            Cancelar
          </Button>
          <Button type="submit" disabled={submitting} className="flex-1">
            <Check className="size-4" aria-hidden />
            {submitting ? 'Guardando…' : submitLabel}
          </Button>
        </div>
      </Card>
    </form>
  )
}
