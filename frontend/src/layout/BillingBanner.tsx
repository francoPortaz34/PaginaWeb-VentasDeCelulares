import { CircleAlert } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { monthLabel } from '../account/format'
import { ACCOUNT_PATH } from '../app/navigation'
import { useMe } from '../auth/context'
import { formatIsoDate } from '../lib/format'

/**
 * Aviso de pago arriba de todas las pantallas: dorado mientras falta pagar el mes
 * (hasta el 5) y rojo desde el 6. No se muestra en "Mi cuenta", que ya lo detalla.
 */
export function BillingBanner() {
  const { business } = useMe()
  const { pathname } = useLocation()
  if (!business || business.status !== 'active' || pathname === ACCOUNT_PATH) return null

  const { state, next_month, due_date } = business.billing
  if (state === 'paid') return null

  const overdue = state === 'overdue'
  return (
    <div
      role="status"
      className={`mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border px-4 py-3 text-sm ${
        overdue ? 'border-danger/40 bg-danger/10' : 'border-accent/35 bg-accent/10'
      }`}
    >
      <CircleAlert
        className={`size-5 shrink-0 ${overdue ? 'text-danger' : 'text-accent'}`}
        aria-hidden
      />
      <p className="flex-1">
        {overdue ? (
          <>
            <strong>Cuenta suspendida temporalmente:</strong> no se registró el pago de{' '}
            {monthLabel(next_month)}.
          </>
        ) : (
          <>
            Tenés pendiente el pago de {monthLabel(next_month)}. Vence el {formatIsoDate(due_date)}.
          </>
        )}
      </p>
      <Link
        to={ACCOUNT_PATH}
        className={`font-semibold ${overdue ? 'text-danger' : 'text-accent hover:text-accent-hover'}`}
      >
        Ver cómo pagar →
      </Link>
    </div>
  )
}
