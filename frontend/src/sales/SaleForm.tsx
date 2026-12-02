import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleCheck,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent, type InputHTMLAttributes } from 'react'
import { ApiError } from '../api/client'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { EmptyState } from '../components/EmptyState'
import { Field, INPUT_CLASS } from '../components/Field'
import { MoneyField } from '../components/MoneyField'
import { SearchInput } from '../components/SearchInput'
import { Segmented } from '../components/Segmented'
import { StepIndicator } from '../components/StepIndicator'
import { findCustomerByDocument } from '../customers/api'
import { listDevices, type Device } from '../devices/api'
import { deviceSpecs } from '../devices/format'
import { useLatestRate } from '../exchange-rates/useLatestRate'
import { formatIsoDate, formatMoney, parseAmount } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import type { SaleInput } from './api'
import {
  CUSTOMER_STEP,
  documentDigits,
  isCompleteDocument,
  STEPS,
  toSaleInput,
  validateStep,
  type SaleErrors,
  type SaleField,
  type SaleFormValues,
} from './form'
import { convert, PAYMENT_LABELS } from './format'

const PAYMENT_OPTIONS = Object.entries(PAYMENT_LABELS).map(([value, label]) => ({
  value: value as SaleFormValues['payment_method'],
  label,
}))

interface SaleFormProps {
  initialValues: SaleFormValues
  onSubmit: (data: SaleInput) => Promise<void>
}

export function SaleForm({ initialValues, onSubmit }: SaleFormProps) {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState<SaleErrors>({})
  // Si el equipo ya viene elegido (desde su ficha), se arranca en el cliente.
  const [step, setStep] = useState(initialValues.device ? CUSTOMER_STEP : 0)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const isLastStep = step === STEPS.length - 1

  const set = <K extends SaleField>(field: K, value: SaleFormValues[K]) => {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: undefined }))
  }

  const update = useCallback(
    (changes: Partial<SaleFormValues>) => setValues((current) => ({ ...current, ...changes })),
    [],
  )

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
      await onSubmit(toSaleInput(values))
    } catch (error) {
      setSubmitting(false)
      if (error instanceof ApiError && error.status === 409) {
        setErrors({ device: error.message })
        setValues((current) => ({ ...current, device: null }))
        setStep(0)
      } else {
        setFormError(error instanceof Error ? error.message : 'No se pudo registrar la venta')
      }
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="max-w-xl">
      <StepIndicator titles={STEPS.map((s) => s.title)} current={step} onSelect={setStep} />

      <Card className="mt-6">
        <h2 className="mb-6 text-lg font-semibold">{STEPS[step].title}</h2>
        {step === 0 && (
          <DeviceStep
            selected={values.device}
            error={errors.device}
            onSelect={(device) => {
              set('device', device)
              update({ price: device.price.replace('.', ','), currency: device.price_currency })
            }}
          />
        )}
        {step === 1 && <CustomerStep values={values} errors={errors} set={set} update={update} />}
        {step === 2 && <PaymentStep values={values} errors={errors} set={set} />}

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
                {submitting ? 'Registrando…' : 'Registrar venta'}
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
  values: SaleFormValues
  errors: SaleErrors
  set: <K extends SaleField>(field: K, value: SaleFormValues[K]) => void
}

function DeviceStep({
  selected,
  error,
  onSelect,
}: {
  selected: Device | null
  error?: string
  onSelect: (device: Device) => void
}) {
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 250)
    return () => clearTimeout(timer)
  }, [search])

  const { state } = useAsync(
    () => listDevices({ status: 'available', q: query || undefined }),
    query,
  )

  return (
    <div className="flex flex-col gap-4">
      <SearchInput value={search} onChange={setSearch} placeholder="Buscar por IMEI o modelo" />

      {error && (
        <p role="alert" className="text-danger text-sm">
          {error}
        </p>
      )}

      {state.status === 'loading' && (
        <div className="bg-surface-raised h-40 animate-pulse rounded-xl" />
      )}
      {state.status === 'error' && <EmptyState message="No se pudo cargar el stock." />}
      {state.status === 'ready' &&
        (state.data.length === 0 ? (
          <EmptyState message="No hay equipos disponibles que coincidan." />
        ) : (
          <ul className="flex max-h-96 flex-col gap-2 overflow-y-auto" role="listbox">
            {state.data.map((device) => {
              const isSelected = device.id === selected?.id
              return (
                <li key={device.id} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    onClick={() => onSelect(device)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border p-4 text-left transition-colors ${
                      isSelected
                        ? 'border-accent bg-accent/10'
                        : 'border-line hover:border-fg-muted/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-medium">{device.brand}</p>
                      <p className="text-fg-muted truncate text-sm">{deviceSpecs(device)}</p>
                      <p className="text-fg-muted mt-1 font-mono text-xs">{device.imei}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="font-semibold tabular-nums">
                        {formatMoney(device.price, device.price_currency)}
                      </span>
                      {isSelected && <CircleCheck className="text-accent size-5" aria-hidden />}
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        ))}
    </div>
  )
}

type Lookup = { document: string; found: boolean }

function CustomerStep({
  values,
  errors,
  set,
  update,
}: StepProps & { update: (changes: Partial<SaleFormValues>) => void }) {
  const [lookup, setLookup] = useState<Lookup | null>(null)
  const document = documentDigits(values.document_id)
  const complete = isCompleteDocument(values.document_id)

  // Al completar el DNI se busca el cliente y, si existe, se completan sus datos.
  useEffect(() => {
    if (!complete) return
    let active = true
    const timer = setTimeout(() => {
      findCustomerByDocument(document).then(
        (customer) => {
          if (!active) return
          setLookup({ document, found: customer !== null })
          if (customer) {
            update({ full_name: customer.full_name, email: customer.email, phone: customer.phone })
          }
        },
        () => active && setLookup(null),
      )
    }, 300)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [document, complete, update])

  const current = complete && lookup?.document === document ? lookup : null

  const textField = (
    field: 'full_name' | 'email' | 'phone',
    label: string,
    props: InputHTMLAttributes<HTMLInputElement>,
  ) => (
    <Field label={label} error={errors[field]}>
      {({ id, describedBy }) => (
        <input
          id={id}
          value={values[field]}
          onChange={(e) => set(field, e.target.value)}
          aria-invalid={!!errors[field]}
          aria-describedby={describedBy}
          className={INPUT_CLASS}
          {...props}
        />
      )}
    </Field>
  )

  return (
    <div className="flex flex-col gap-2">
      <Field
        label="DNI"
        error={errors.document_id}
        hint={
          current?.found ? (
            <span className="text-success inline-flex items-center gap-1">
              <UserCheck className="size-3.5" aria-hidden />
              Cliente registrado: completamos sus datos
            </span>
          ) : current ? (
            <span className="inline-flex items-center gap-1">
              <UserPlus className="size-3.5" aria-hidden />
              Cliente nuevo: se registra al guardar la venta
            </span>
          ) : (
            'Con o sin puntos'
          )
        }
      >
        {({ id, describedBy }) => (
          <input
            id={id}
            value={values.document_id}
            onChange={(e) => set('document_id', e.target.value)}
            aria-invalid={!!errors.document_id}
            aria-describedby={describedBy}
            inputMode="numeric"
            autoComplete="off"
            autoFocus
            maxLength={10}
            className={`${INPUT_CLASS} tabular-nums`}
          />
        )}
      </Field>
      {textField('full_name', 'Nombre completo', { autoComplete: 'off' })}
      {textField('email', 'Correo', { type: 'email', inputMode: 'email', autoComplete: 'off' })}
      {textField('phone', 'Teléfono', { type: 'tel', inputMode: 'tel', autoComplete: 'off' })}
    </div>
  )
}

function PaymentStep({ values, errors, set }: StepProps) {
  return (
    <div className="flex flex-col gap-2">
      <MoneyField
        label="Precio final"
        amount={values.price}
        currency={values.currency}
        error={errors.price}
        onAmount={(value) => set('price', value)}
        onCurrency={(value) => set('currency', value)}
        autoFocus
      />

      <div className="mb-2 flex flex-col gap-2">
        <span className="text-sm font-medium">Forma de pago</span>
        <Segmented
          label="Forma de pago"
          options={PAYMENT_OPTIONS}
          value={values.payment_method}
          onChange={(value) => set('payment_method', value)}
        />
      </div>

      {values.payment_method === 'card' && (
        <Field label="Cuotas" error={errors.installments}>
          {({ id, describedBy }) => (
            <input
              id={id}
              value={values.installments}
              onChange={(e) => set('installments', e.target.value.replace(/\D/g, ''))}
              aria-invalid={!!errors.installments}
              aria-describedby={describedBy}
              inputMode="numeric"
              placeholder="Ej.: 1, 3, 6, 12"
              className={`${INPUT_CLASS} tabular-nums`}
            />
          )}
        </Field>
      )}

      <Field label="Fecha de la venta" error={errors.sold_on}>
        {({ id, describedBy }) => (
          <input
            id={id}
            type="date"
            value={values.sold_on}
            onChange={(e) => set('sold_on', e.target.value)}
            aria-invalid={!!errors.sold_on}
            aria-describedby={describedBy}
            className={`${INPUT_CLASS} [color-scheme:dark]`}
          />
        )}
      </Field>

      <WarrantyField values={values} errors={errors} set={set} />

      <Field label="Notas (opcional)">
        {({ id, describedBy }) => (
          <textarea
            id={id}
            value={values.notes}
            onChange={(e) => set('notes', e.target.value)}
            aria-describedby={describedBy}
            rows={2}
            maxLength={500}
            className={`${INPUT_CLASS} py-3`}
          />
        )}
      </Field>

      <SaleSummary values={values} />
    </div>
  )
}

function WarrantyField({ values, errors, set }: StepProps) {
  if (!values.has_warranty) {
    return (
      <div className="mb-5">
        <Button variant="secondary" onClick={() => set('has_warranty', true)}>
          <ShieldCheck className="size-4" aria-hidden />
          Agregar garantía
        </Button>
      </div>
    )
  }

  return (
    <Field label="Garantía (meses)" error={errors.warranty_months}>
      {({ id, describedBy }) => (
        <div className="flex gap-2">
          <input
            id={id}
            value={values.warranty_months}
            onChange={(e) => set('warranty_months', e.target.value.replace(/\D/g, ''))}
            aria-invalid={!!errors.warranty_months}
            aria-describedby={describedBy}
            inputMode="numeric"
            placeholder="Ej.: 3"
            autoFocus
            className={`${INPUT_CLASS} tabular-nums`}
          />
          <Button
            variant="ghost"
            aria-label="Quitar garantía"
            onClick={() => {
              set('has_warranty', false)
              set('warranty_months', '')
            }}
          >
            <X className="size-4" aria-hidden />
          </Button>
        </div>
      )}
    </Field>
  )
}

/** Resumen con la ganancia estimada. La definitiva la calcula la API con la cotización de la fecha. */
function SaleSummary({ values }: { values: SaleFormValues }) {
  const rate = useLatestRate()
  const device = values.device
  const price = parseAmount(values.price)
  if (!device || !price) return null

  const sameCurrency = device.cost_currency === values.currency
  const rateValue = rate.status === 'ready' ? Number(rate.rate.rate) : null
  const cost =
    sameCurrency || rateValue
      ? convert(Number(device.cost), device.cost_currency, values.currency, rateValue ?? 1)
      : null
  const profit = cost === null ? null : Number(price) - cost

  return (
    <dl className="border-line bg-canvas mt-2 grid grid-cols-2 gap-y-2 rounded-xl border p-4 text-sm">
      <dt className="text-fg-muted">Equipo</dt>
      <dd className="text-right">
        {device.brand} {device.model}
      </dd>
      <dt className="text-fg-muted">Cliente</dt>
      <dd className="truncate text-right">{values.full_name || '—'}</dd>
      <dt className="text-fg-muted">Precio final</dt>
      <dd className="text-right font-medium tabular-nums">{formatMoney(price, values.currency)}</dd>
      <dt className="text-fg-muted">Ganancia estimada</dt>
      <dd
        className={`text-right font-semibold tabular-nums ${profit !== null && profit < 0 ? 'text-danger' : 'text-accent'}`}
      >
        {profit === null ? '—' : formatMoney(profit, values.currency)}
      </dd>
      {!sameCurrency && rate.status === 'ready' && (
        <p className="text-fg-muted col-span-2 text-xs">
          Costo convertido con el dólar oficial del {formatIsoDate(rate.rate.rate_date)}.
        </p>
      )}
    </dl>
  )
}
