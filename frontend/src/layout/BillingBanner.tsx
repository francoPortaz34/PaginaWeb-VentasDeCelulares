import { CircleAlert } from 'lucide-react'
import { Link, useLocation } from 'react-router'
import { billingNotice } from '../account/format'
import { ACCOUNT_PATH } from '../app/navigation'
import { useMe } from '../auth/context'

/**
 * Aviso de pago arriba de todas las pantallas: dorado desde 5 días antes del
 * vencimiento y rojo cuando ya venció. No se muestra en "Mi cuenta", que ya lo detalla.
 */
export function BillingBanner() {
  const { business } = useMe()
  const { pathname } = useLocation()
  if (!business || business.status !== 'active' || pathname === ACCOUNT_PATH) return null

  const notice = billingNotice(business.billing)
  if (!notice) return null

  const overdue = business.billing.state === 'overdue'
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
        {notice.title && <strong>{notice.title} </strong>}
        {notice.text}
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
