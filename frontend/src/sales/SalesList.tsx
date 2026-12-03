import { Link, useNavigate } from 'react-router'
import { formatIsoDate, formatMoney, type Currency } from '../lib/format'
import type { Sale } from './api'
import { formatSaleNumber, isVoided, paymentDescription, profitIn } from './format'

interface ListOptions {
  showCustomer: boolean
  /** Moneda en la que se muestra la ganancia; por defecto, la de cada venta. */
  profitCurrency?: Currency
}

interface SalesListProps extends Partial<ListOptions> {
  sales: Sale[]
}

/** Ventas en tabla (PC) o tarjetas (celular). Las anuladas se muestran atenuadas. */
export function SalesList({ sales, showCustomer = true, profitCurrency }: SalesListProps) {
  const options = { showCustomer, profitCurrency }
  return (
    <>
      <SalesTable sales={sales} options={options} />
      <SalesCards sales={sales} options={options} />
    </>
  )
}

function VoidedBadge() {
  return (
    <span className="bg-danger/10 text-danger rounded-full px-2.5 py-1 text-xs font-medium">
      Anulada
    </span>
  )
}

function Profit({ sale, currency = sale.currency }: { sale: Sale; currency?: Currency }) {
  if (isVoided(sale)) return <VoidedBadge />
  const value = profitIn(sale, currency)
  return (
    <span className={`font-semibold tabular-nums ${value < 0 ? 'text-danger' : 'text-accent'}`}>
      {formatMoney(value, currency)}
    </span>
  )
}

function SalesTable({ sales, options }: { sales: Sale[]; options: ListOptions }) {
  const { showCustomer, profitCurrency } = options
  const navigate = useNavigate()

  return (
    <div className="border-line hidden overflow-hidden rounded-2xl border md:block">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface text-fg-muted text-xs tracking-wide uppercase">
          <tr>
            <th className="px-5 py-3 font-medium">Nº</th>
            <th className="px-5 py-3 font-medium">Fecha</th>
            <th className="px-5 py-3 font-medium">Equipo</th>
            {showCustomer && <th className="px-5 py-3 font-medium">Cliente</th>}
            <th className="px-5 py-3 font-medium">Pago</th>
            <th className="px-5 py-3 text-right font-medium">Precio</th>
            <th className="px-5 py-3 text-right font-medium">Ganancia</th>
          </tr>
        </thead>
        <tbody className="divide-line divide-y">
          {sales.map((sale) => (
            <tr
              key={sale.id}
              onClick={() => navigate(`/ventas/${sale.id}`)}
              className={`hover:bg-surface cursor-pointer transition-colors ${isVoided(sale) ? 'opacity-60' : ''}`}
            >
              <td className="text-fg-muted px-5 py-4 tabular-nums">
                {formatSaleNumber(sale.number).slice(3)}
              </td>
              <td className="text-fg-muted px-5 py-4">{formatIsoDate(sale.sold_on)}</td>
              <td className="px-5 py-4">
                <Link
                  to={`/ventas/${sale.id}`}
                  className="font-medium"
                  onClick={(event) => event.stopPropagation()}
                >
                  {sale.device.brand} {sale.device.model}
                </Link>
                <p className="text-fg-muted font-mono text-xs">{sale.device.imei}</p>
              </td>
              {showCustomer && <td className="px-5 py-4">{sale.customer.full_name}</td>}
              <td className="text-fg-muted px-5 py-4">{paymentDescription(sale)}</td>
              <td className="px-5 py-4 text-right font-medium tabular-nums">
                {formatMoney(sale.price, sale.currency)}
              </td>
              <td className="px-5 py-4 text-right">
                <Profit sale={sale} currency={profitCurrency} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function SalesCards({ sales, options }: { sales: Sale[]; options: ListOptions }) {
  const { showCustomer, profitCurrency } = options
  return (
    <ul className="flex flex-col gap-3 md:hidden">
      {sales.map((sale) => (
        <li key={sale.id}>
          <Link
            to={`/ventas/${sale.id}`}
            className={`border-line bg-surface active:bg-surface-raised block rounded-2xl border p-4 ${isVoided(sale) ? 'opacity-60' : ''}`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold">
                  {sale.device.brand} {sale.device.model}
                </p>
                <p className="text-fg-muted truncate text-sm">
                  {showCustomer ? `${sale.customer.full_name} · ` : ''}
                  {formatIsoDate(sale.sold_on)} · {formatSaleNumber(sale.number)}
                </p>
              </div>
              <p className="shrink-0 font-semibold tabular-nums">
                {formatMoney(sale.price, sale.currency)}
              </p>
            </div>
            <div className="mt-3 flex items-center justify-between gap-3 text-sm">
              <span className="text-fg-muted">{paymentDescription(sale)}</span>
              <Profit sale={sale} currency={profitCurrency} />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  )
}
