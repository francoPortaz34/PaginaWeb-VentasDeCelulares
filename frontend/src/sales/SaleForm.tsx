import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleCheck,
  Repeat,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '../api/client'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { EmptyState } from '../components/EmptyState'
import { Field, INPUT_CLASS } from '../components/Field'
import { MoneyField } from '../components/MoneyField'
import { SearchInput } from '../components/SearchInput'
import { Segmented } from '../components/Segmented'
import { StepIndicator } from '../components/StepIndicator'
import { StepTransition } from '../components/StepTransition'
import { listCustomers } from '../customers/api'
import { listDevices, type Device } from '../devices/api'
import { BatteryIndicator } from '../devices/BatteryIndicator'
import { DeviceThumb } from '../devices/DeviceThumb'
import { deviceName, deviceSpecs, formatPrice, isSellable } from '../devices/format'
import { ImeiText } from '../devices/ImeiText'
import { IMEI_LENGTH } from '../devices/imei'
import { IphoneFields, type IphoneField } from '../devices/IphoneFields'
import { ScanImeiButton } from '../devices/ScanImeiButton'
import { useLatestRate } from '../exchange-rates/useLatestRate'
import { formatIsoDate, formatMoney, parseAmount } from '../lib/format'
import { useAsync } from '../lib/useAsync'
import type { SaleInput } from './api'
import {
  amountToPay,
  CUSTOMER_STEP,
  PAYMENT_STEP,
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
      if (error instanceof ApiError && error.status === 409 && error.message.includes('IMEI')) {
        // El equipo que entrega el cliente ya está en el stock.
        setErrors({ trade_in_imei: error.message })
        setStep(PAYMENT_STEP)
      } else if (error instanceof ApiError && error.status === 409) {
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
        <StepTransition step={step}>
          <h2 className="mb-6 text-lg font-semibold">{STEPS[step].title}</h2>
          {step === 0 && (
            <DeviceStep
              selected={values.device}
              error={errors.device}
              onSelect={(device) => {
                set('device', device)
                update({
                  price: device.price?.replace('.', ',') ?? '',
                  currency: device.price_currency ?? 'USD',
                })
              }}
            />
          )}
          {step === 1 && <CustomerStep values={values} errors={errors} set={set} update={update} />}
          {step === 2 && <PaymentStep values={values} errors={errors} set={set} />}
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

  // Los equipos sin precio no se pueden vender hasta que se lo carguen.
  const sellable = state.status === 'ready' ? state.data.filter(isSellable) : []
  const unpriced = state.status === 'ready' ? state.data.length - sellable.length : 0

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
        (sellable.length === 0 ? (
          <EmptyState message="No hay equipos disponibles que coincidan." />
        ) : (
          <ul className="flex max-h-96 flex-col gap-2 overflow-y-auto" role="listbox">
            {sellable.map((device) => {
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
                    <div className="flex min-w-0 items-center gap-3">
                      <DeviceThumb color={device.color} />
                      <div className="min-w-0">
                        <p className="font-medium">{deviceName(device)}</p>
                        <p className="text-fg-muted flex flex-wrap items-center gap-x-2 text-sm">
                          {deviceSpecs(device)}
                          {device.battery_health && (
                            <BatteryIndicator percent={device.battery_health} />
                          )}
                        </p>
                        <ImeiText value={device.imei} className="text-fg-muted mt-1 block" />
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="font-semibold tabular-nums">{formatPrice(device)}</span>
                      {isSelected && <CircleCheck className="text-accent size-5" aria-hidden />}
                    </div>
                  </button>
                </li>
              )
            })}
          </ul>
        ))}
      {unpriced > 0 && (
        <p className="text-fg-muted text-xs">
          {unpriced === 1
            ? 'Hay 1 equipo sin precio de venta: cargáselo en Stock para poder venderlo.'
            : `Hay ${unpriced} equipos sin precio de venta: cargáselo en Stock para poder venderlos.`}
        </p>
      )}
    </div>
  )
}

const MIN_SEARCH = 2
const MAX_SUGGESTIONS = 5

function CustomerStep({
  values,
  errors,
  set,
  update,
}: StepProps & { update: (changes: Partial<SaleFormValues>) => void }) {
  const [query, setQuery] = useState('')
  const name = values.full_name.trim()

  useEffect(() => {
    const timer = setTimeout(() => setQuery(name), 250)
    return () => clearTimeout(timer)
  }, [name])

  const { state: suggestions } = useAsync(
    () => (query.length >= MIN_SEARCH ? listCustomers(query) : Promise.resolve([])),
    query,
  )

  if (values.customer) {
    return (
      <div className="border-accent bg-accent/10 flex items-center justify-between gap-3 rounded-xl border p-4">
        <div className="min-w-0">
          <p className="text-success inline-flex items-center gap-1 text-xs font-medium">
            <UserCheck className="size-3.5" aria-hidden />
            Cliente registrado
          </p>
          <p className="mt-1 font-semibold">{values.customer.full_name}</p>
          {values.customer.phone && (
            <p className="text-fg-muted text-sm">{values.customer.phone}</p>
          )}
        </div>
        <Button
          variant="ghost"
          onClick={() => update({ customer: null, full_name: '', phone: '' })}
        >
          Cambiar
        </Button>
      </div>
    )
  }

  const matches = suggestions.status === 'ready' ? suggestions.data.slice(0, MAX_SUGGESTIONS) : []

  return (
    <div className="flex flex-col gap-2">
      <Field
        label="Nombre completo"
        error={errors.full_name}
        hint={
          matches.length > 0 ? (
            'Elegí un cliente registrado o seguí escribiendo para crear uno nuevo'
          ) : name.length >= MIN_SEARCH ? (
            <span className="inline-flex items-center gap-1">
              <UserPlus className="size-3.5" aria-hidden />
              Cliente nuevo: se registra al guardar la venta
            </span>
          ) : (
            'Escribí el nombre para buscar clientes registrados'
          )
        }
      >
        {({ id, describedBy }) => (
          <input
            id={id}
            value={values.full_name}
            onChange={(e) => set('full_name', e.target.value)}
            aria-invalid={!!errors.full_name}
            aria-describedby={describedBy}
            autoComplete="off"
            autoFocus
            className={INPUT_CLASS}
          />
        )}
      </Field>

      {matches.length > 0 && (
        <ul className="-mt-1 mb-4 flex flex-col gap-2" aria-label="Clientes registrados">
          {matches.map((customer) => (
            <li key={customer.id}>
              <button
                type="button"
                onClick={() =>
                  update({ customer, full_name: customer.full_name, phone: customer.phone ?? '' })
                }
                className="border-line hover:border-accent flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors"
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{customer.full_name}</span>
                  {customer.phone && (
                    <span className="text-fg-muted block text-sm">{customer.phone}</span>
                  )}
                </span>
                <span className="text-fg-muted shrink-0 text-xs">
                  {customer.purchases} {customer.purchases === 1 ? 'compra' : 'compras'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Field label="Teléfono (opcional)" error={errors.phone}>
        {({ id, describedBy }) => (
          <input
            id={id}
            type="tel"
            inputMode="tel"
            value={values.phone}
            onChange={(e) => set('phone', e.target.value)}
            aria-invalid={!!errors.phone}
            aria-describedby={describedBy}
            autoComplete="off"
            className={INPUT_CLASS}
          />
        )}
      </Field>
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

      <TradeInFields values={values} errors={errors} set={set} />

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

const TRADE_IN_FIELDS = {
  model: 'trade_in_model',
  storage_gb: 'trade_in_storage_gb',
  color: 'trade_in_color',
  battery_health: 'trade_in_battery_health',
} as const satisfies Record<IphoneField, SaleField>

/** Parte de pago: el iPhone que entrega el cliente entra al stock sin precio de venta. */
function TradeInFields({ values, errors, set }: StepProps) {
  if (!values.has_trade_in) {
    return (
      <div className="mb-5">
        <Button variant="secondary" onClick={() => set('has_trade_in', true)}>
          <Repeat className="size-4" aria-hidden />
          Entrega un iPhone como parte de pago
        </Button>
      </div>
    )
  }

  const iphone = {
    model: values.trade_in_model,
    storage_gb: values.trade_in_storage_gb,
    color: values.trade_in_color,
    battery_health: values.trade_in_battery_health,
  }
  const iphoneErrors = {
    model: errors.trade_in_model,
    storage_gb: errors.trade_in_storage_gb,
    battery_health: errors.trade_in_battery_health,
  }
  const toPay = amountToPay(values)

  return (
    <fieldset className="border-line mb-5 flex flex-col gap-2 rounded-xl border p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <legend className="font-semibold">Parte de pago</legend>
          <p className="text-fg-muted text-sm">
            Entra al stock sin precio de venta: se lo ponés cuando lo quieras vender.
          </p>
        </div>
        <Button
          variant="ghost"
          aria-label="Quitar parte de pago"
          onClick={() => set('has_trade_in', false)}
        >
          <X className="size-4" aria-hidden />
        </Button>
      </div>

      <IphoneFields
        values={iphone}
        errors={iphoneErrors}
        onChange={(field, value) => set(TRADE_IN_FIELDS[field], value)}
        autoFocus
      />

      <Field label="IMEI" error={errors.trade_in_imei} hint="Marcá *#06# en el equipo para verlo">
        {({ id, describedBy }) => (
          <div className="flex gap-2">
            <input
              id={id}
              value={values.trade_in_imei}
              onChange={(e) =>
                set('trade_in_imei', e.target.value.replace(/\D/g, '').slice(0, IMEI_LENGTH))
              }
              aria-invalid={!!errors.trade_in_imei}
              aria-describedby={describedBy}
              inputMode="numeric"
              autoComplete="off"
              placeholder="15 dígitos"
              className={`${INPUT_CLASS} font-mono tracking-wider`}
            />
            <ScanImeiButton onScan={(imei) => set('trade_in_imei', imei)} />
          </div>
        )}
      </Field>

      <Field
        label={`Valor que le reconocés (${values.currency})`}
        error={errors.trade_in_value}
        hint={
          toPay !== null && toPay >= 0
            ? `El cliente paga ${formatMoney(toPay, values.currency)} con la forma de pago elegida.`
            : 'Se descuenta del precio final, en la misma moneda.'
        }
      >
        {({ id, describedBy }) => (
          <input
            id={id}
            value={values.trade_in_value}
            onChange={(e) => set('trade_in_value', e.target.value)}
            aria-invalid={!!errors.trade_in_value}
            aria-describedby={describedBy}
            inputMode="decimal"
            placeholder="0,00"
            autoComplete="off"
            className={`${INPUT_CLASS} tabular-nums`}
          />
        )}
      </Field>
    </fieldset>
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
  const tradeIn = values.has_trade_in ? parseAmount(values.trade_in_value) : null

  const sameCurrency = device.cost_currency === values.currency
  const rateValue = rate.status === 'ready' ? Number(rate.rates.blue.rate) : null
  const cost =
    sameCurrency || rateValue
      ? convert(Number(device.cost), device.cost_currency, values.currency, rateValue ?? 1)
      : null
  const profit = cost === null ? null : Number(price) - cost

  return (
    <dl className="border-line bg-canvas mt-2 grid grid-cols-2 gap-y-2 rounded-xl border p-4 text-sm">
      <dt className="text-fg-muted">Equipo</dt>
      <dd className="text-right">{deviceName(device)}</dd>
      <dt className="text-fg-muted">Cliente</dt>
      <dd className="truncate text-right">{values.full_name || '—'}</dd>
      <dt className="text-fg-muted">Precio final</dt>
      <dd className="text-right font-medium tabular-nums">{formatMoney(price, values.currency)}</dd>
      {tradeIn && (
        <>
          <dt className="text-fg-muted">Parte de pago</dt>
          <dd className="text-right tabular-nums">
            {values.trade_in_model.trim() || 'iPhone'} · −{formatMoney(tradeIn, values.currency)}
          </dd>
          <dt className="text-fg-muted">Saldo a pagar</dt>
          <dd className="text-right font-medium tabular-nums">
            {formatMoney(amountToPay(values)!, values.currency)}
          </dd>
        </>
      )}
      <dt className="text-fg-muted">Ganancia estimada</dt>
      <dd
        className={`text-right font-semibold tabular-nums ${profit !== null && profit < 0 ? 'text-danger' : 'text-accent'}`}
      >
        {profit === null ? '—' : formatMoney(profit, values.currency)}
      </dd>
      {!sameCurrency && rate.status === 'ready' && (
        <p className="text-fg-muted col-span-2 text-xs">
          Costo convertido con el dólar blue del {formatIsoDate(rate.rates.blue.rate_date)}.
        </p>
      )}
    </dl>
  )
}
