import { moneyParts, type Currency } from '../lib/format'
import { useCountUp } from '../lib/useCountUp'

interface MoneyProps {
  amount: number | string
  currency: Currency
  className?: string
}

/**
 * Monto con el símbolo y los centavos más chicos y atenuados, para que la vista
 * vaya directo a la cifra. Hereda el tamaño y el color del texto que lo rodea.
 */
export function Money({ amount, currency, className = '' }: MoneyProps) {
  const { symbol, integer, decimals } = moneyParts(amount, currency)
  return (
    <span className={`whitespace-nowrap tabular-nums ${className}`}>
      <span className="mr-[0.25em] text-[0.65em] font-medium opacity-60">{symbol}</span>
      {integer}
      <span className="text-[0.65em] opacity-60">{decimals}</span>
    </span>
  )
}

/** Monto que cuenta hasta su valor al aparecer y al cambiar (tarjetas de resumen). */
export function CountUpMoney({ amount, ...props }: MoneyProps) {
  return <Money amount={useCountUp(Number(amount))} {...props} />
}

/** Número entero que cuenta hasta su valor, como las cantidades de los resúmenes. */
export function CountUpNumber({ value }: { value: number }) {
  return <>{Math.round(useCountUp(value))}</>
}
