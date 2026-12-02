import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { SearchInput } from '../components/SearchInput'
import { listCustomers, type CustomerSummary } from '../customers/api'
import { formatIsoDate } from '../lib/format'
import { useAsync } from '../lib/useAsync'

export function CustomersPage() {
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

  const { state } = useAsync(() => listCustomers(query || undefined), query)

  return (
    <>
      <PageHeader
        title="Clientes"
        description="Se registran automáticamente al cargar una venta."
      />
      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Buscar por nombre, DNI, correo o teléfono"
        className="mb-6"
      />

      {state.status === 'loading' && <div className="bg-surface h-40 animate-pulse rounded-2xl" />}
      {state.status === 'error' && <EmptyState message="No se pudieron cargar los clientes." />}
      {state.status === 'ready' &&
        (state.data.length === 0 ? (
          <EmptyState
            message={
              query ? 'No hay clientes que coincidan.' : 'Todavía no hay clientes registrados.'
            }
          />
        ) : (
          <>
            <p className="text-fg-muted mb-3 text-sm">
              {state.data.length} {state.data.length === 1 ? 'cliente' : 'clientes'}
            </p>
            <CustomersTable customers={state.data} />
            <CustomersCards customers={state.data} />
          </>
        ))}
    </>
  )
}

const purchasesLabel = (n: number) => `${n} ${n === 1 ? 'compra' : 'compras'}`

function CustomersTable({ customers }: { customers: CustomerSummary[] }) {
  const navigate = useNavigate()

  return (
    <div className="border-line hidden overflow-hidden rounded-2xl border md:block">
      <table className="w-full text-left text-sm">
        <thead className="bg-surface text-fg-muted text-xs tracking-wide uppercase">
          <tr>
            <th className="px-5 py-3 font-medium">Cliente</th>
            <th className="px-5 py-3 font-medium">DNI</th>
            <th className="px-5 py-3 font-medium">Contacto</th>
            <th className="px-5 py-3 text-right font-medium">Compras</th>
            <th className="px-5 py-3 font-medium">Última compra</th>
          </tr>
        </thead>
        <tbody className="divide-line divide-y">
          {customers.map((customer) => (
            <tr
              key={customer.id}
              onClick={() => navigate(`/clientes/${customer.id}`)}
              className="hover:bg-surface cursor-pointer transition-colors"
            >
              <td className="px-5 py-4">
                <Link
                  to={`/clientes/${customer.id}`}
                  className="font-medium"
                  onClick={(event) => event.stopPropagation()}
                >
                  {customer.full_name}
                </Link>
              </td>
              <td className="text-fg-muted px-5 py-4 tabular-nums">{customer.document_id}</td>
              <td className="text-fg-muted px-5 py-4">
                {customer.phone}
                <span className="block text-xs">{customer.email}</span>
              </td>
              <td className="px-5 py-4 text-right tabular-nums">{customer.purchases}</td>
              <td className="text-fg-muted px-5 py-4">
                {customer.last_purchase_on ? formatIsoDate(customer.last_purchase_on) : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function CustomersCards({ customers }: { customers: CustomerSummary[] }) {
  return (
    <ul className="flex flex-col gap-3 md:hidden">
      {customers.map((customer) => (
        <li key={customer.id}>
          <Link
            to={`/clientes/${customer.id}`}
            className="border-line bg-surface active:bg-surface-raised block rounded-2xl border p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="font-semibold">{customer.full_name}</p>
              <span className="text-accent shrink-0 text-sm font-medium">
                {purchasesLabel(customer.purchases)}
              </span>
            </div>
            <p className="text-fg-muted mt-1 text-sm">
              DNI {customer.document_id} · {customer.phone}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  )
}
