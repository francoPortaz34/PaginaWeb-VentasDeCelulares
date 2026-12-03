import { Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ButtonLink } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { SearchInput } from '../components/SearchInput'
import { listExpenses } from '../expenses/api'
import { ExpensesList } from '../expenses/ExpensesList'
import { useAsync } from '../lib/useAsync'

export function ExpensesPage() {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const [search, setSearch] = useState(query)

  useEffect(() => {
    const timer = setTimeout(
      () => setParams(search.trim() ? { q: search.trim() } : {}, { replace: true }),
      250,
    )
    return () => clearTimeout(timer)
  }, [search, setParams])

  const { state } = useAsync(() => listExpenses({ q: query || undefined }), query, 'gastos')

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          title="Gastos"
          description="Alquiler, servicios, publicidad y otros gastos del negocio. Se descuentan de las ganancias."
        />
        <div className="hidden md:block">
          <ButtonLink to="/gastos/nuevo">
            <Plus className="size-5" aria-hidden />
            Nuevo gasto
          </ButtonLink>
        </div>
      </div>

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Buscar por descripción"
        className="mb-6"
      />

      {state.status === 'loading' && <div className="bg-surface h-40 animate-pulse rounded-2xl" />}
      {state.status === 'error' && <EmptyState message="No se pudieron cargar los gastos." />}
      {state.status === 'ready' &&
        (state.data.length === 0 ? (
          <EmptyState
            message={query ? 'No hay gastos que coincidan.' : 'Todavía no hay gastos registrados.'}
          />
        ) : (
          <ExpensesList expenses={state.data} />
        ))}

      <ButtonLink
        to="/gastos/nuevo"
        aria-label="Nuevo gasto"
        className="fixed right-4 bottom-24 z-10 size-14 rounded-full !px-0 shadow-lg shadow-black/40 md:hidden"
      >
        <Plus className="size-6" aria-hidden />
      </ButtonLink>
    </>
  )
}
