import { Check, HandCoins, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Field, INPUT_CLASS } from '../components/Field'
import type { DebtInput, SupplierInput } from './api'
import { DebtFields } from './DebtFields'
import {
  hasErrors,
  NAME_MAX,
  NOTES_MAX,
  toDebtInput,
  toSupplierInput,
  validateSupplier,
  type DebtFormValues,
  type SupplierErrors,
  type SupplierFormValues,
} from './form'

interface SupplierFormProps {
  initialValues: SupplierFormValues
  submitLabel: string
  /** En el alta se puede anotar lo que ya se le debe. */
  allowDebt?: boolean
  onSubmit: (data: SupplierInput, debt: DebtInput | null) => Promise<void>
}

type TextField = 'name' | 'phone' | 'notes'

export function SupplierForm({
  initialValues,
  submitLabel,
  allowDebt,
  onSubmit,
}: SupplierFormProps) {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState<SupplierErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const set = (field: TextField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }
  const setDebt = <K extends keyof DebtFormValues>(field: K, value: DebtFormValues[K]) => {
    setValues((current) => ({ ...current, debt: { ...current.debt, [field]: value } }))
    setErrors((current) => ({ ...current, debt: { ...current.debt, [field]: undefined } }))
  }
  const toggleDebt = (has_debt: boolean) => {
    setValues((current) => ({ ...current, has_debt }))
    setErrors((current) => ({ ...current, debt: undefined }))
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const found = validateSupplier(values)
    setErrors(found)
    if (hasErrors(found) || submitting) return

    setSubmitting(true)
    setFormError(null)
    try {
      await onSubmit(toSupplierInput(values), values.has_debt ? toDebtInput(values.debt) : null)
    } catch (error) {
      setSubmitting(false)
      setFormError(error instanceof Error ? error.message : 'No se pudo guardar el proveedor')
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="max-w-xl">
      <Card className="flex flex-col gap-2">
        <Field label="Nombre" error={errors.name}>
          {({ id, describedBy }) => (
            <input
              id={id}
              value={values.name}
              onChange={(e) => set('name', e.target.value)}
              aria-invalid={!!errors.name}
              aria-describedby={describedBy}
              placeholder="Persona o empresa"
              maxLength={NAME_MAX}
              autoFocus={allowDebt}
              className={INPUT_CLASS}
            />
          )}
        </Field>

        <Field label="Teléfono (opcional)" error={errors.phone}>
          {({ id, describedBy }) => (
            <input
              id={id}
              type="tel"
              value={values.phone}
              onChange={(e) => set('phone', e.target.value)}
              aria-invalid={!!errors.phone}
              aria-describedby={describedBy}
              placeholder="11 5555-0000"
              inputMode="tel"
              className={INPUT_CLASS}
            />
          )}
        </Field>

        <Field label="Notas (opcional)">
          {({ id, describedBy }) => (
            <textarea
              id={id}
              value={values.notes}
              onChange={(e) => set('notes', e.target.value)}
              aria-describedby={describedBy}
              placeholder="Ej.: entrega los martes, trabaja con transferencia"
              maxLength={NOTES_MAX}
              rows={3}
              className={`${INPUT_CLASS} py-3`}
            />
          )}
        </Field>

        {allowDebt &&
          (values.has_debt ? (
            <fieldset className="border-line mb-2 flex flex-col gap-2 rounded-xl border p-4">
              <div className="mb-3 flex items-start justify-between gap-3">
                <legend className="font-semibold">Deuda con el proveedor</legend>
                <Button variant="ghost" aria-label="Quitar deuda" onClick={() => toggleDebt(false)}>
                  <X className="size-4" aria-hidden />
                </Button>
              </div>
              <DebtFields
                values={values.debt}
                errors={errors.debt ?? {}}
                onChange={setDebt}
                autoFocus
              />
            </fieldset>
          ) : (
            <div className="mb-4">
              <Button variant="secondary" onClick={() => toggleDebt(true)}>
                <HandCoins className="size-4" aria-hidden />
                Le debo plata a este proveedor
              </Button>
            </div>
          ))}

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
