import { ArrowLeft, Mail, Phone } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { Card } from '../components/Card'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { getCustomer, getCustomerSales, type CustomerSummary } from '../customers/api'
import { useAsync } from '../lib/useAsync'
import type { Sale } from '../sales/api'
import { SalesList } from '../sales/SalesList'

export function CustomerDetailPage() {
  const { id = '' } = useParams()
  const { state } = useAsync(() => Promise.all([getCustomer(id), getCustomerSales(id)]), id)

  return (
    <>
      <Link
        to="/clientes"
        className="text-fg-muted hover:text-fg mb-4 inline-flex items-center gap-2 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Volver a clientes
      </Link>

      {state.status === 'loading' && <div className="bg-surface h-64 animate-pulse rounded-2xl" />}
      {state.status === 'error' && <EmptyState message="No se encontró el cliente." />}
      {state.status === 'ready' && (
        <CustomerDetail customer={state.data[0]} sales={state.data[1]} />
      )}
    </>
  )
}

function CustomerDetail({ customer, sales }: { customer: CustomerSummary; sales: Sale[] }) {
  return (
    <>
      <PageHeader title={customer.full_name} description={`DNI ${customer.document_id}`} />

      <Card className="mb-8 flex flex-col gap-3 text-sm sm:flex-row sm:gap-8">
        <a
          href={`tel:${customer.phone}`}
          className="hover:text-accent inline-flex items-center gap-2"
        >
          <Phone className="text-accent size-4" aria-hidden />
          {customer.phone}
        </a>
        <a
          href={`mailto:${customer.email}`}
          className="hover:text-accent inline-flex items-center gap-2"
        >
          <Mail className="text-accent size-4" aria-hidden />
          {customer.email}
        </a>
      </Card>

      <h2 className="mb-4 text-lg font-semibold">Historial de compras</h2>
      {sales.length === 0 ? (
        <EmptyState message="Este cliente no tiene compras." />
      ) : (
        <SalesList sales={sales} showCustomer={false} />
      )}
    </>
  )
}
