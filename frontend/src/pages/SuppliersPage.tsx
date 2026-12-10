import { Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ButtonLink } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { SearchInput } from '../components/SearchInput'
import { useAsync } from '../lib/useAsync'
import { listSuppliers, type Supplier } from '../suppliers/api'
import { pendingLabel } from '../suppliers/form'

export function SuppliersPage() {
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

  const { state } = useAsync(() => listSuppliers(query || undefined), query, 'proveedores')

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          title="Proveedores"
          description="Las personas y empresas a las que les comprás equipos, y lo que les debés."
        />
        <ButtonLink to="/proveedores/nuevo">
          <Plus className="size-5" aria-hidden />
          Nuevo proveedor
        </ButtonLink>
      </div>

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Buscar por nombre o teléfono"
        className="mb-6"
      />

      {state.status === 'loading' && <div className="bg-surface h-40 animate-pulse rounded-2xl" />}
      {state.status === 'error' && <EmptyState message="No se pudieron cargar los proveedores." />}
      {state.status === 'ready' &&
        (state.data.length === 0 ? (
          <EmptyState
            message={
              query ? 'No hay proveedores que coincidan.' : 'Todavía no cargaste proveedores.'
            }
            action={query ? undefined : { to: '/proveedores/nuevo', label: 'Agregar proveedor' }}
          />
        ) : (
          <SuppliersList suppliers={state.data} />
        ))}
    </>
  )
}

function SuppliersList({ suppliers }: { suppliers: Supplier[] }) {
  return (
    <ul className="stagger border-line divide-line divide-y overflow-hidden rounded-2xl border">
      {suppliers.map((supplier) => {
        const pending = pendingLabel(supplier)
        return (
          <li key={supplier.id}>
            <Link
              to={`/proveedores/${supplier.id}`}
              className="bg-surface hover:bg-surface-raised flex items-center justify-between gap-4 px-5 py-4 transition-colors"
            >
              <div className="min-w-0">
                <p className="truncate font-medium">{supplier.name}</p>
                {supplier.phone && (
                  <p className="text-fg-muted text-sm tabular-nums">{supplier.phone}</p>
                )}
              </div>
              {pending ? (
                <div className="shrink-0 text-right">
                  <p className="text-fg-muted text-xs">Le debés</p>
                  <p className="text-accent text-sm font-semibold tabular-nums">{pending}</p>
                </div>
              ) : (
                <span className="text-fg-muted shrink-0 text-sm">Sin deudas</span>
              )}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
