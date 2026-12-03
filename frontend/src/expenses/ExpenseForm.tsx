import { Check } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Field, INPUT_CLASS } from '../components/Field'
import { MoneyField } from '../components/MoneyField'
import type { ExpenseInput } from './api'
import {
  DESCRIPTION_MAX,
  toExpenseInput,
  validateExpense,
  type ExpenseErrors,
  type ExpenseField,
  type ExpenseFormValues,
} from './form'

interface ExpenseFormProps {
  initialValues: ExpenseFormValues
  submitLabel: string
  onSubmit: (data: ExpenseInput) => Promise<void>
}

export function ExpenseForm({ initialValues, submitLabel, onSubmit }: ExpenseFormProps) {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState<ExpenseErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const set = <K extends ExpenseField>(field: K, value: ExpenseFormValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const found = validateExpense(values)
    setErrors(found)
    if (Object.keys(found).length || submitting) return

    setSubmitting(true)
    setFormError(null)
    try {
      await onSubmit(toExpenseInput(values))
    } catch (error) {
      setSubmitting(false)
      setFormError(error instanceof Error ? error.message : 'No se pudo guardar el gasto')
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="max-w-xl">
      <Card className="flex flex-col gap-2">
        <Field label="Descripción" error={errors.description}>
          {({ id, describedBy }) => (
            <input
              id={id}
              value={values.description}
              onChange={(e) => set('description', e.target.value)}
              aria-invalid={!!errors.description}
              aria-describedby={describedBy}
              placeholder="Ej.: alquiler, luz, publicidad"
              maxLength={DESCRIPTION_MAX}
              autoFocus
              className={INPUT_CLASS}
            />
          )}
        </Field>

        <MoneyField
          label="Monto"
          amount={values.amount}
          currency={values.currency}
          error={errors.amount}
          onAmount={(value) => set('amount', value)}
          onCurrency={(value) => set('currency', value)}
        />

        <Field
          label="Fecha"
          error={errors.spent_on}
          hint="Se convierte con el dólar oficial de ese día."
        >
          {({ id, describedBy }) => (
            <input
              id={id}
              type="date"
              value={values.spent_on}
              onChange={(e) => set('spent_on', e.target.value)}
              aria-invalid={!!errors.spent_on}
              aria-describedby={describedBy}
              className={`${INPUT_CLASS} [color-scheme:dark]`}
            />
          )}
        </Field>

        {formError && (
          <p role="alert" className="text-danger mt-2 text-sm">
            {formError}
          </p>
        )}

        <Button type="submit" disabled={submitting} className="mt-2 w-full">
          <Check className="size-4" aria-hidden />
          {submitting ? 'Guardando…' : submitLabel}
        </Button>
      </Card>
    </form>
  )
}
