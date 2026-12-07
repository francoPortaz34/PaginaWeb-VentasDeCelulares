import { Link, useNavigate } from 'react-router'
import { Money } from '../components/Money'
import { DeviceThumb } from '../devices/DeviceThumb'
import { deviceName } from '../devices/format'
import { ImeiText } from '../devices/ImeiText'
import { formatIsoDate, type Currency } from '../lib/format'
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
    <Money
      amount={value}
      currency={currency}
      className={`font-semibold ${value < 0 ? 'text-danger' : 'text-accent'}`}
    />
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
        <tbody className="stagger divide-line divide-y">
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
                <div className="flex items-center gap-3">
                  <DeviceThumb color={sale.device.color} />
                  <div>
                    <Link
                      to={`/ventas/${sale.id}`}
                      className="font-medium"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {deviceName(sale.device)}
                    </Link>
                    <ImeiText value={sale.device.imei} className="text-fg-muted block" />
                  </div>
                </div>
              </td>
              {showCustomer && <td className="px-5 py-4">{sale.customer.full_name}</td>}
              <td className="text-fg-muted px-5 py-4">{paymentDescription(sale)}</td>
              <td className="px-5 py-4 text-right font-medium">
                <Money amount={sale.price} currency={sale.currency} />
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
    <ul className="stagger flex flex-col gap-3 md:hidden">
      {sales.map((sale) => (
        <li key={sale.id}>
          <Link
            to={`/ventas/${sale.id}`}
            className={`border-line bg-surface active:bg-surface-raised block rounded-2xl border p-4 ${isVoided(sale) ? 'opacity-60' : ''}`}
          >
            <div className="flex items-start gap-3">
              <DeviceThumb color={sale.device.color} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{deviceName(sale.device)}</p>
                <p className="text-fg-muted truncate text-sm">
                  {showCustomer ? `${sale.customer.full_name} · ` : ''}
                  {formatIsoDate(sale.sold_on)} · {formatSaleNumber(sale.number)}
                </p>
              </div>
              <p className="shrink-0 font-semibold">
                <Money amount={sale.price} currency={sale.currency} />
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
