import { ArrowLeft, Ban } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { EmptyState } from '../components/EmptyState'
import { Field, INPUT_CLASS } from '../components/Field'
import { PageHeader } from '../components/PageHeader'
import { getExpense, updateExpense, voidExpense, type Expense } from '../expenses/api'
import { ExpenseForm } from '../expenses/ExpenseForm'
import { isExpenseVoided } from '../expenses/format'
import { valuesFromExpense } from '../expenses/form'
import { formatIsoDate, formatMoney } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import { withFlash } from '../layout/flash'

export function ExpenseDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { state, reload } = useAsync(() => getExpense(id), id)

  return (
    <>
      <Link
        to="/gastos"
        className="text-fg-muted hover:text-fg mb-4 inline-flex items-center gap-2 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Volver a gastos
      </Link>

      {state.status === 'loading' && <div className="bg-surface h-64 animate-pulse rounded-2xl" />}
      {state.status === 'error' && <EmptyState message="No se encontró el gasto." />}
      {state.status === 'ready' &&
        (isExpenseVoided(state.data) ? (
          <VoidedExpense expense={state.data} />
        ) : (
          <>
            <PageHeader
              title={state.data.description}
              description={`Gasto del ${formatIsoDate(state.data.spent_on)}`}
            />
            <ExpenseForm
              key={state.data.id}
              initialValues={valuesFromExpense(state.data)}
              submitLabel="Guardar cambios"
              onSubmit={async (data) => {
                await updateExpense(id, data)
                navigate('/gastos', withFlash('Cambios guardados'))
              }}
            />
            <VoidExpense expenseId={state.data.id} onVoided={reload} />
          </>
        ))}
    </>
  )
}

function VoidedExpense({ expense }: { expense: Expense }) {
  return (
    <div className="max-w-xl">
      <PageHeader
        title={expense.description}
        description={`Gasto del ${formatIsoDate(expense.spent_on)}`}
      />
      <p className="border-danger/30 bg-danger/5 text-danger mb-6 rounded-xl border px-4 py-3 text-sm">
        Gasto anulado el {new Date(expense.voided_at!).toLocaleDateString('es-AR')}
        {expense.void_reason ? `: ${expense.void_reason}.` : '.'} No se descuenta de las ganancias.
      </p>
      <Card>
        <p className="text-fg-muted text-sm">Monto</p>
        <p className="text-fg-muted mt-2 text-3xl font-semibold tabular-nums line-through">
          {formatMoney(expense.amount, expense.currency)}
        </p>
      </Card>
    </div>
  )
}

function VoidExpense({ expenseId, onVoided }: { expenseId: string; onVoided: () => void }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!open) {
    return (
      <Button variant="danger" onClick={() => setOpen(true)} className="mt-6">
        <Ban className="size-4" aria-hidden />
        Anular gasto
      </Button>
    )
  }

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await voidExpense(expenseId, reason.trim() || null)
      onVoided()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo anular el gasto')
      setBusy(false)
    }
  }

  return (
    <Card className="border-danger/30 mt-6 max-w-xl">
      <h2 className="font-semibold">Anular gasto</h2>
      <p className="text-fg-muted mt-1 mb-4 text-sm">
        El gasto queda registrado como anulado y deja de descontarse de las ganancias.
      </p>
      <Field label="Motivo (opcional)" error={error}>
        {({ id, describedBy }) => (
          <input
            id={id}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            aria-describedby={describedBy}
            placeholder="Ej.: cargado dos veces"
            maxLength={500}
            autoFocus
            className={INPUT_CLASS}
          />
        )}
      </Field>
      <div className="flex gap-3">
        <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
          Cancelar
        </Button>
        <Button variant="danger" onClick={confirm} disabled={busy}>
          {busy ? 'Anulando…' : 'Confirmar anulación'}
        </Button>
      </div>
    </Card>
  )
}
