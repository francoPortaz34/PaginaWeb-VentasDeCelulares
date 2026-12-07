import { useNavigate } from 'react-router'
import { PageHeader } from '../components/PageHeader'
import { createExpense } from '../expenses/api'
import { ExpenseForm } from '../expenses/ExpenseForm'
import { emptyExpenseValues } from '../expenses/form'
import { withFlash } from '../layout/flash'

export function NewExpensePage() {
  const navigate = useNavigate()

  return (
    <>
      <PageHeader title="Nuevo gasto" description="Se descuenta de las ganancias del período." />
      <ExpenseForm
        initialValues={emptyExpenseValues()}
        submitLabel="Guardar gasto"
        onSubmit={async (data) => {
          await createExpense(data)
          navigate('/gastos', withFlash('Gasto registrado'))
        }}
      />
    </>
  )
}
