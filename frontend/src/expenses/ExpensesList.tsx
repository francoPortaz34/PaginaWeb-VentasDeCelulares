import { Link } from 'react-router'
import { formatIsoDate, formatMoney } from '../lib/format'
import type { Expense } from './api'
import { isExpenseVoided } from './format'

function Amount({ expense }: { expense: Expense }) {
  if (isExpenseVoided(expense)) {
    return (
      <span className="bg-danger/10 text-danger rounded-full px-2.5 py-1 text-xs font-medium">
        Anulado
      </span>
    )
  }
  return (
    <span className="font-semibold tabular-nums">
      {formatMoney(expense.amount, expense.currency)}
    </span>
  )
}

/** Gastos como filas que llevan al detalle. Los anulados se muestran atenuados. */
export function ExpensesList({ expenses }: { expenses: Expense[] }) {
  return (
    <ul className="stagger border-line divide-line divide-y overflow-hidden rounded-2xl border">
      {expenses.map((expense) => (
        <li key={expense.id}>
          <Link
            to={`/gastos/${expense.id}`}
            className={`bg-surface hover:bg-surface-raised flex items-center justify-between gap-4 px-5 py-4 transition-colors ${
              isExpenseVoided(expense) ? 'opacity-60' : ''
            }`}
          >
            <div className="min-w-0">
              <p className="truncate font-medium">{expense.description}</p>
              <p className="text-fg-muted text-sm">{formatIsoDate(expense.spent_on)}</p>
            </div>
            <Amount expense={expense} />
          </Link>
        </li>
      ))}
    </ul>
  )
}
