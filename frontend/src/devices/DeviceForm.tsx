import { ArrowLeft, ArrowRight, Check, CircleCheck, ExternalLink } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { Field, INPUT_CLASS } from '../components/Field'
import { MoneyField } from '../components/MoneyField'
import { Segmented } from '../components/Segmented'
import { StepIndicator } from '../components/StepIndicator'
import { StepTransition } from '../components/StepTransition'
import { formatMoney } from '../lib/format'
import type { DeviceInput } from './api'
import { OWNERSHIP_LABELS } from './format'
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
import { ENACOM_IMEI_URL, IMEI_LENGTH } from './imei'
import { IphoneFields } from './IphoneFields'
import { ScanImeiButton } from './ScanImeiButton'
import { SupplierPicker } from '../suppliers/SupplierPicker'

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
      <StepIndicator titles={STEPS.map((s) => s.title)} current={step} onSelect={setStep} />

      <Card className="mt-6">
        <StepTransition step={step}>
          <h2 className="mb-6 text-lg font-semibold">{STEPS[step].title}</h2>
          {step === 0 && <EquipmentStep values={values} errors={errors} set={set} />}
          {step === 1 && <ImeiStep values={values} errors={errors} set={set} />}
          {step === 2 && <PricesStep values={values} errors={errors} set={set} />}
          {step === 3 && <DetailsStep values={values} errors={errors} set={set} />}
        </StepTransition>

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

interface StepProps {
  values: DeviceFormValues
  errors: FormErrors
  set: <K extends FieldName>(field: K, value: DeviceFormValues[K]) => void
}

function EquipmentStep({ values, errors, set }: StepProps) {
  return (
    <div className="flex flex-col gap-2">
      <IphoneFields values={values} errors={errors} onChange={set} autoFocus />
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
            {values.imei.length}/{IMEI_LENGTH} dígitos · Escaneá la caja o marcá *#06# en el equipo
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
        <div className="flex gap-2">
          <div className="relative flex-1">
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
          <ScanImeiButton onScan={(imei) => set('imei', imei)} />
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
        label="Precio de venta (opcional)"
        hint="Sin precio, el equipo queda en stock pero no se puede vender hasta que se lo cargues."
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

const OWNERSHIP_OPTIONS = [
  { value: 'own', label: OWNERSHIP_LABELS.own },
  { value: 'consignment', label: OWNERSHIP_LABELS.consignment },
] as const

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
      <div className="mb-2 flex flex-col gap-2">
        <span className="text-sm font-medium">Propiedad</span>
        <Segmented
          label="Propiedad"
          options={OWNERSHIP_OPTIONS}
          value={values.ownership}
          onChange={(value) => set('ownership', value)}
        />
        <span className="text-fg-muted min-h-5 text-xs">
          {values.ownership === 'consignment'
            ? 'Es de otra persona y lo vendés por ella: en Costo va lo que le tenés que pagar.'
            : 'El equipo es del negocio.'}
        </span>
      </div>
      <Field label="Proveedor (opcional)">
        {({ id, describedBy }) => (
          <SupplierPicker
            id={id}
            describedBy={describedBy}
            value={values.supplier}
            onChange={(value) => set('supplier', value)}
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
