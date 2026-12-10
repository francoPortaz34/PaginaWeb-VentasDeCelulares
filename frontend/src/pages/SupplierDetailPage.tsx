import { ArrowLeft, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Button } from '../components/Button'
import { Card } from '../components/Card'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { withFlash } from '../layout/flash'
import { useAsync } from '../lib/useAsync'
import { getSupplier, removeSupplier, updateSupplier, type Supplier } from '../suppliers/api'
import { pendingLabel, valuesFromSupplier } from '../suppliers/form'
import { SupplierDebts } from '../suppliers/SupplierDebts'
import { SupplierForm } from '../suppliers/SupplierForm'

export function SupplierDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { state, reload } = useAsync(() => getSupplier(id), id)

  return (
    <>
      <Link
        to="/proveedores"
        className="text-fg-muted hover:text-fg mb-4 inline-flex items-center gap-2 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Volver a proveedores
      </Link>

      {state.status === 'loading' && <div className="bg-surface h-64 animate-pulse rounded-2xl" />}
      {state.status === 'error' && <EmptyState message="No se encontró el proveedor." />}
      {state.status === 'ready' && (
        <>
          <PageHeader title={state.data.name} description={state.data.phone ?? undefined} />
          <PendingTotal supplier={state.data} />
          <SupplierDebts supplierId={id} onChange={reload} />

          <h2 className="mb-3 text-lg font-semibold">Datos del proveedor</h2>
          <SupplierForm
            key={state.data.id}
            initialValues={valuesFromSupplier(state.data)}
            submitLabel="Guardar cambios"
            onSubmit={async (data) => {
              await updateSupplier(id, data)
              navigate('/proveedores', withFlash('Cambios guardados'))
            }}
          />
          <RemoveSupplier
            supplier={state.data}
            onRemoved={() => navigate('/proveedores', withFlash('Proveedor quitado'))}
          />
        </>
      )}
    </>
  )
}

function PendingTotal({ supplier }: { supplier: Supplier }) {
  const pending = pendingLabel(supplier)
  return (
    <Card className="mb-8 max-w-xl">
      <p className="text-fg-muted text-sm">Le debés</p>
      <p className="text-accent mt-1 text-2xl font-semibold tabular-nums md:text-3xl">
        {pending ?? 'Nada'}
      </p>
      {supplier.notes && (
        <p className="text-fg-muted mt-3 text-sm whitespace-pre-line">{supplier.notes}</p>
      )}
    </Card>
  )
}

function RemoveSupplier({ supplier, onRemoved }: { supplier: Supplier; onRemoved: () => void }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (supplier.pending_debts > 0) {
    return (
      <p className="text-fg-muted mt-6 max-w-xl text-sm">
        Para quitar este proveedor, primero pagá o quitá sus deudas pendientes.
      </p>
    )
  }

  if (!open) {
    return (
      <Button variant="danger" onClick={() => setOpen(true)} className="mt-6">
        <Trash2 className="size-4" aria-hidden />
        Quitar proveedor
      </Button>
    )
  }

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await removeSupplier(supplier.id)
      onRemoved()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo quitar el proveedor')
      setBusy(false)
    }
  }

  return (
    <Card className="border-danger/30 mt-6 max-w-xl">
      <h2 className="font-semibold">Quitar proveedor</h2>
      <p className="text-fg-muted mt-1 mb-4 text-sm">
        Deja de aparecer en la lista. Los gastos que registraste al pagarle se mantienen.
      </p>
      {error && (
        <p role="alert" className="text-danger mb-3 text-sm">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
          Cancelar
        </Button>
        <Button variant="danger" onClick={confirm} disabled={busy}>
          {busy ? 'Quitando…' : 'Confirmar'}
        </Button>
      </div>
    </Card>
  )
}
