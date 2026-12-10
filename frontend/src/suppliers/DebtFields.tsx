import { Field, INPUT_CLASS } from '../components/Field'
import { MoneyField } from '../components/MoneyField'
import { DETAIL_MAX, type DebtErrors, type DebtFormValues } from './form'

interface DebtFieldsProps {
  values: DebtFormValues
  errors: DebtErrors
  onChange: <K extends keyof DebtFormValues>(field: K, value: DebtFormValues[K]) => void
  autoFocus?: boolean
}

/** Monto, fecha y detalle de una deuda: en el alta del proveedor y al agregar o editar. */
export function DebtFields({ values, errors, onChange, autoFocus }: DebtFieldsProps) {
  return (
    <>
      <MoneyField
        label="Monto adeudado"
        amount={values.amount}
        currency={values.currency}
        error={errors.amount}
        hint="No se descuenta de las ganancias hasta que la marques como pagada."
        onAmount={(value) => onChange('amount', value)}
        onCurrency={(value) => onChange('currency', value)}
        autoFocus={autoFocus}
      />
      <Field label="Fecha del pedido" error={errors.incurred_on}>
        {({ id, describedBy }) => (
          <input
            id={id}
            type="date"
            value={values.incurred_on}
            onChange={(e) => onChange('incurred_on', e.target.value)}
            aria-invalid={!!errors.incurred_on}
            aria-describedby={describedBy}
            className={`${INPUT_CLASS} [color-scheme:dark]`}
          />
        )}
      </Field>
      <Field label="Detalle (opcional)">
        {({ id, describedBy }) => (
          <input
            id={id}
            value={values.detail}
            onChange={(e) => onChange('detail', e.target.value)}
            aria-describedby={describedBy}
            placeholder="Ej.: pedido de 3 iPhone 15"
            maxLength={DETAIL_MAX}
            className={INPUT_CLASS}
          />
        )}
      </Field>
    </>
  )
}
