import { ArrowLeft, ArrowRight, Check, CircleCheck, ExternalLink } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Field, INPUT_CLASS } from '../components/Field'
import { Segmented } from '../components/Segmented'
import { formatMoney, type Currency } from '../lib/format'
import type { DeviceInput } from './api'
import {
  estimatedMargin,
  IMEI_STEP,
  imeiError,
  STEPS,
  toDeviceInput,
  validateStep,
  type DeviceFormValues,
  type FieldName,
  type FormErrors,
} from './form'
import { formatStorage } from './format'
import { ENACOM_IMEI_URL, IMEI_LENGTH } from './imei'

const BRANDS = ['Apple', 'Samsung', 'Motorola', 'Xiaomi', 'Google', 'OPPO', 'TCL']
const STORAGE_GB = [32, 64, 128, 256, 512, 1024]
const CURRENCIES = [
  { value: 'USD', label: 'USD' },
  { value: 'ARS', label: 'ARS' },
] as const

interface DeviceFormProps {
  initialValues: DeviceFormValues
  submitLabel: string
  onSubmit: (data: DeviceInput) => Promise<void>
}

export function DeviceForm({ initialValues, submitLabel, onSubmit }: DeviceFormProps) {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState<FormErrors>({})
  const [step, setStep] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const isLastStep = step === STEPS.length - 1

  const set = <K extends FieldName>(field: K, value: DeviceFormValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  /** Lleva al primer paso con errores antes de `upTo`. Devuelve si todos son válidos. */
  const validateUpTo = (upTo: number): boolean => {
    for (let i = 0; i < upTo; i++) {
      const stepErrors = validateStep(i, values)
      if (Object.keys(stepErrors).length) {
        setErrors(stepErrors)
        setStep(i)
        return false
      }
    }
    return true
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    if (!isLastStep) {
      if (validateUpTo(step + 1)) setStep(step + 1)
      return
    }
    if (!validateUpTo(STEPS.length) || submitting) return

    setSubmitting(true)
    setFormError(null)
    try {
      await onSubmit(toDeviceInput(values))
    } catch (error) {
      setSubmitting(false)
      if (error instanceof ApiError && error.status === 409) {
        setErrors({ imei: error.message })
        setStep(IMEI_STEP)
      } else {
        setFormError(error instanceof Error ? error.message : 'No se pudo guardar')
      }
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="max-w-xl">
      <StepIndicator current={step} onSelect={(target) => target < step && setStep(target)} />

      <Card className="mt-6">
        <h2 className="mb-6 text-lg font-semibold">{STEPS[step].title}</h2>
        {step === 0 && <EquipmentStep values={values} errors={errors} set={set} />}
        {step === 1 && <ImeiStep values={values} errors={errors} set={set} />}
        {step === 2 && <PricesStep values={values} errors={errors} set={set} />}
        {step === 3 && <DetailsStep values={values} errors={errors} set={set} />}

        {formError && (
          <p role="alert" className="text-danger mt-2 text-sm">
            {formError}
          </p>
        )}

        <div className="mt-6 flex gap-3">
          {step > 0 && (
            <Button variant="secondary" onClick={() => setStep(step - 1)} className="flex-1">
              <ArrowLeft className="size-4" aria-hidden />
              Atrás
            </Button>
          )}
          <Button type="submit" disabled={submitting} className="flex-[2]">
            {isLastStep ? (
              <>
                <Check className="size-4" aria-hidden />
                {submitting ? 'Guardando…' : submitLabel}
              </>
            ) : (
              <>
                Siguiente
                <ArrowRight className="size-4" aria-hidden />
              </>
            )}
          </Button>
        </div>
      </Card>
    </form>
  )
}

function StepIndicator({
  current,
  onSelect,
}: {
  current: number
  onSelect: (step: number) => void
}) {
  return (
    <ol className="grid grid-cols-4 gap-2" aria-label="Pasos">
      {STEPS.map((step, index) => {
        const done = index < current
        return (
          <li key={step.title}>
            <button
              type="button"
              onClick={() => onSelect(index)}
              disabled={!done}
              aria-current={index === current ? 'step' : undefined}
              className="flex w-full flex-col gap-2 text-left disabled:cursor-default"
            >
              <span
                className={`h-1 rounded-full transition-colors ${
                  index <= current ? 'bg-accent' : 'bg-line'
                }`}
              />
              <span
                className={`text-xs font-medium ${index === current ? 'text-fg' : 'text-fg-muted'}`}
              >
                <span className="hidden sm:inline">{index + 1}. </span>
                {step.title}
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

interface StepProps {
  values: DeviceFormValues
  errors: FormErrors
  set: <K extends FieldName>(field: K, value: DeviceFormValues[K]) => void
}

function EquipmentStep({ values, errors, set }: StepProps) {
  const storageOptions = [...new Set([...STORAGE_GB, Number(values.storage_gb) || 128])]
    .sort((a, b) => a - b)
    .map((gb) => ({ value: String(gb), label: formatStorage(gb) }))

  return (
    <div className="flex flex-col gap-2">
      <Field label="Marca" error={errors.brand}>
        {({ id, describedBy }) => (
          <>
            <input
              id={id}
              list="brands"
              value={values.brand}
              onChange={(e) => set('brand', e.target.value)}
              aria-invalid={!!errors.brand}
              aria-describedby={describedBy}
              autoComplete="off"
              autoFocus
              className={`${INPUT_CLASS} [&::-webkit-calendar-picker-indicator]:opacity-0`}
            />
            <datalist id="brands">
              {BRANDS.map((brand) => (
                <option key={brand} value={brand} />
              ))}
            </datalist>
          </>
        )}
      </Field>
      <Field label="Modelo" error={errors.model}>
        {({ id, describedBy }) => (
          <input
            id={id}
            value={values.model}
            onChange={(e) => set('model', e.target.value)}
            aria-invalid={!!errors.model}
            aria-describedby={describedBy}
            placeholder="Ej.: iPhone 13, Galaxy S24"
            autoComplete="off"
            className={INPUT_CLASS}
          />
        )}
      </Field>
      <div className="mb-2 flex flex-col gap-2">
        <span className="text-sm font-medium">Capacidad</span>
        <Segmented
          label="Capacidad"
          options={storageOptions}
          value={values.storage_gb || null}
          onChange={(value) => set('storage_gb', value)}
        />
        <span className="text-danger min-h-5 text-xs" aria-live="polite">
          {errors.storage_gb}
        </span>
      </div>
      <Field label="Color (opcional)">
        {({ id, describedBy }) => (
          <input
            id={id}
            value={values.color}
            onChange={(e) => set('color', e.target.value)}
            aria-describedby={describedBy}
            autoComplete="off"
            className={INPUT_CLASS}
          />
        )}
      </Field>
    </div>
  )
}

function ImeiStep({ values, errors, set }: StepProps) {
  const complete = values.imei.length === IMEI_LENGTH
  // Validación inmediata: el error se muestra al completar los 15 dígitos.
  const liveError = errors.imei ?? (complete ? imeiError(values.imei) : null)
  const valid = complete && !liveError

  return (
    <Field
      label="IMEI"
      error={liveError}
      hint={
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="tabular-nums">
            {values.imei.length}/{IMEI_LENGTH} dígitos · Marcá *#06# en el equipo para verlo
          </span>
          <a
            href={ENACOM_IMEI_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent hover:text-accent-hover inline-flex items-center gap-1 font-medium"
          >
            Verificar en ENACOM
            <ExternalLink className="size-3" aria-hidden />
          </a>
        </span>
      }
    >
      {({ id, describedBy }) => (
        <div className="relative">
          <input
            id={id}
            value={values.imei}
            onChange={(e) => set('imei', e.target.value.replace(/\D/g, '').slice(0, IMEI_LENGTH))}
            aria-invalid={!!liveError}
            aria-describedby={describedBy}
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            className={`${INPUT_CLASS} pr-12 font-mono text-lg tracking-widest`}
          />
          {valid && (
            <CircleCheck
              className="text-success absolute top-1/2 right-4 size-5 -translate-y-1/2"
              aria-label="IMEI válido"
            />
          )}
        </div>
      )}
    </Field>
  )
}

function PricesStep({ values, errors, set }: StepProps) {
  const margin = estimatedMargin(values)

  return (
    <div className="flex flex-col gap-2">
      <MoneyField
        label="Costo"
        amount={values.cost}
        currency={values.cost_currency}
        error={errors.cost}
        onAmount={(value) => set('cost', value)}
        onCurrency={(value) => set('cost_currency', value)}
        autoFocus
      />
      <MoneyField
        label="Precio de venta"
        amount={values.price}
        currency={values.price_currency}
        error={errors.price}
        onAmount={(value) => set('price', value)}
        onCurrency={(value) => set('price_currency', value)}
      />
      {margin && (
        <p className="border-line bg-canvas rounded-xl border px-4 py-3 text-sm">
          <span className="text-fg-muted">Ganancia estimada: </span>
          <span
            className={`font-semibold tabular-nums ${margin.amount >= 0 ? 'text-accent' : 'text-danger'}`}
          >
            {formatMoney(margin.amount, values.price_currency)} ({margin.percent.toFixed(0)}%)
          </span>
        </p>
      )}
    </div>
  )
}

interface MoneyFieldProps {
  label: string
  amount: string
  currency: Currency
  error?: string
  onAmount: (value: string) => void
  onCurrency: (value: Currency) => void
  autoFocus?: boolean
}

function MoneyField({
  label,
  amount,
  currency,
  error,
  onAmount,
  onCurrency,
  autoFocus,
}: MoneyFieldProps) {
  return (
    <Field label={label} error={error}>
      {({ id, describedBy }) => (
        <div className="flex gap-2">
          <input
            id={id}
            value={amount}
            onChange={(e) => onAmount(e.target.value)}
            aria-invalid={!!error}
            aria-describedby={describedBy}
            inputMode="decimal"
            placeholder="0,00"
            autoComplete="off"
            autoFocus={autoFocus}
            className={`${INPUT_CLASS} tabular-nums`}
          />
          <Segmented
            label={`Moneda de ${label.toLowerCase()}`}
            options={CURRENCIES}
            value={currency}
            onChange={onCurrency}
            className="shrink-0 flex-nowrap"
          />
        </div>
      )}
    </Field>
  )
}

function DetailsStep({ values, errors, set }: StepProps) {
  return (
    <div className="flex flex-col gap-2">
      <Field label="Fecha de ingreso" error={errors.received_on}>
        {({ id, describedBy }) => (
          <input
            id={id}
            type="date"
            value={values.received_on}
            onChange={(e) => set('received_on', e.target.value)}
            aria-invalid={!!errors.received_on}
            aria-describedby={describedBy}
            className={`${INPUT_CLASS} [color-scheme:dark]`}
          />
        )}
      </Field>
      <Field label="Proveedor (opcional)">
        {({ id, describedBy }) => (
          <input
            id={id}
            value={values.supplier}
            onChange={(e) => set('supplier', e.target.value)}
            aria-describedby={describedBy}
            autoComplete="off"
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
            rows={3}
            maxLength={500}
            placeholder="Estado de la batería, detalles estéticos, accesorios…"
            className={`${INPUT_CLASS} py-3`}
          />
        )}
      </Field>
    </div>
  )
}
