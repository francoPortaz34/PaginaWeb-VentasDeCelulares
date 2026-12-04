import type { ReactNode } from 'react'
import type { Currency } from '../lib/format'
import { Field, INPUT_CLASS } from './Field'
import { Segmented } from './Segmented'

const CURRENCIES = [
  { value: 'USD', label: 'USD' },
  { value: 'ARS', label: 'ARS' },
] as const

interface MoneyFieldProps {
  label: string
  amount: string
  currency: Currency
  error?: string
  hint?: ReactNode
  onAmount: (value: string) => void
  onCurrency: (value: Currency) => void
  autoFocus?: boolean
}

export function MoneyField({
  label,
  amount,
  currency,
  error,
  hint,
  onAmount,
  onCurrency,
  autoFocus,
}: MoneyFieldProps) {
  return (
    <Field label={label} error={error} hint={hint}>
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
