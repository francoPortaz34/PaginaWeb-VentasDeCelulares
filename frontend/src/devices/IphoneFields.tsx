import { Field, INPUT_CLASS } from '../components/Field'
import { Segmented } from '../components/Segmented'
import { formatStorage } from './format'
import { IPHONE_MODELS, IPHONE_STORAGE_GB } from './iphones'

export interface IphoneValues {
  model: string
  storage_gb: string
  color: string
  battery_health: string
}

export type IphoneField = keyof IphoneValues

interface IphoneFieldsProps {
  values: IphoneValues
  errors: Partial<Record<IphoneField, string>>
  onChange: (field: IphoneField, value: string) => void
  autoFocus?: boolean
}

/** Modelo, capacidad, color y batería de un iPhone. */
export function IphoneFields({ values, errors, onChange, autoFocus }: IphoneFieldsProps) {
  const storageOptions = [...new Set([...IPHONE_STORAGE_GB, Number(values.storage_gb) || 128])]
    .sort((a, b) => a - b)
    .map((gb) => ({ value: String(gb), label: formatStorage(gb) }))

  return (
    <>
      <Field label="Modelo" error={errors.model}>
        {({ id, describedBy }) => (
          <>
            <input
              id={id}
              list="iphone-models"
              value={values.model}
              onChange={(e) => onChange('model', e.target.value)}
              aria-invalid={!!errors.model}
              aria-describedby={describedBy}
              placeholder="Ej.: iPhone 15 Pro"
              autoComplete="off"
              autoFocus={autoFocus}
              className={`${INPUT_CLASS} [&::-webkit-calendar-picker-indicator]:opacity-0`}
            />
            <datalist id="iphone-models">
              {IPHONE_MODELS.map((model) => (
                <option key={model} value={model} />
              ))}
            </datalist>
          </>
        )}
      </Field>
      <div className="mb-2 flex flex-col gap-2">
        <span className="text-sm font-medium">Capacidad</span>
        <Segmented
          label="Capacidad"
          options={storageOptions}
          value={values.storage_gb || null}
          onChange={(value) => onChange('storage_gb', value)}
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
            onChange={(e) => onChange('color', e.target.value)}
            aria-describedby={describedBy}
            autoComplete="off"
            className={INPUT_CLASS}
          />
        )}
      </Field>
      <Field
        label="Salud de la batería (opcional)"
        error={errors.battery_health}
        hint="En el iPhone: Ajustes › Batería › Estado de la batería"
      >
        {({ id, describedBy }) => (
          <div className="relative w-32">
            <input
              id={id}
              inputMode="numeric"
              maxLength={3}
              value={values.battery_health}
              onChange={(e) => onChange('battery_health', e.target.value.replace(/\D/g, ''))}
              aria-invalid={!!errors.battery_health}
              aria-describedby={describedBy}
              placeholder="Ej.: 87"
              autoComplete="off"
              className={`${INPUT_CLASS} pr-9`}
            />
            <span className="text-fg-muted pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm">
              %
            </span>
          </div>
        )}
      </Field>
    </>
  )
}
