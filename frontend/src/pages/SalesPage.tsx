import { Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ButtonLink } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { SearchInput } from '../components/SearchInput'
import { useAsync } from '../lib/useAsync'
import { listSales } from '../sales/api'
import { SalesList } from '../sales/SalesList'

export function SalesPage() {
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

  const { state } = useAsync(() => listSales({ q: query || undefined }), query, 'ventas')

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          title="Ventas"
          description="Ventas registradas, de la más reciente a la más antigua."
        />
        <div className="hidden md:block">
          <ButtonLink to="/ventas/nueva">
            <Plus className="size-5" aria-hidden />
            Nueva venta
          </ButtonLink>
        </div>
      </div>

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Buscar por cliente, IMEI o modelo"
        className="mb-6"
      />

      {state.status === 'loading' && <div className="bg-surface h-40 animate-pulse rounded-2xl" />}
      {state.status === 'error' && <EmptyState message="No se pudieron cargar las ventas." />}
      {state.status === 'ready' &&
        (state.data.length === 0 ? (
          <EmptyState
            message={query ? 'No hay ventas que coincidan.' : 'Todavía no hay ventas registradas.'}
          />
        ) : (
          <SalesList sales={state.data} />
        ))}

      <ButtonLink
        to="/ventas/nueva"
        aria-label="Nueva venta"
        className="fixed right-4 bottom-24 z-10 size-14 rounded-full !px-0 shadow-lg shadow-black/40 md:hidden"
      >
        <Plus className="size-6" aria-hidden />
      </ButtonLink>
    </>
  )
}
