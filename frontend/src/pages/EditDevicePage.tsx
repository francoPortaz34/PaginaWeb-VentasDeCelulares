import { ArchiveRestore, ArrowLeft, Receipt, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Button, ButtonLink } from '../components/Button'
import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'
import { getDevice, restoreDevice, retireDevice, updateDevice, type Device } from '../devices/api'
import { DeviceForm } from '../devices/DeviceForm'
import { deviceDetails, deviceName, isSellable } from '../devices/format'
import { valuesFromDevice } from '../devices/form'
import { StatusBadge } from '../devices/StatusBadge'
import { useAsync } from '../lib/useAsync'
import { withFlash } from '../layout/flash'

export function EditDevicePage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { state, reload } = useAsync(() => getDevice(id), id)

  return (
    <>
      <Link
        to="/stock"
        className="text-fg-muted hover:text-fg mb-4 inline-flex items-center gap-2 text-sm"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Volver al stock
      </Link>

      {state.status === 'loading' && <div className="bg-surface h-64 animate-pulse rounded-2xl" />}
      {state.status === 'error' && <EmptyState message="No se encontró el equipo." />}
      {state.status === 'ready' && (
        <>
          <div className="mb-2 flex flex-wrap items-start justify-between gap-4">
            <PageHeader title={deviceName(state.data)} description={deviceDetails(state.data)} />
            <StatusActions device={state.data} onChange={reload} />
          </div>
          {state.data.status === 'sold' && (
            <p className="border-accent/30 bg-accent/5 text-fg-muted mb-6 max-w-xl rounded-xl border px-4 py-3 text-sm">
              Este equipo está vendido. Los cambios no modifican la venta ya registrada.
            </p>
          )}
          <DeviceForm
            key={state.data.id}
            initialValues={valuesFromDevice(state.data)}
            submitLabel="Guardar cambios"
            onSubmit={async (data) => {
              await updateDevice(id, data)
              navigate('/stock', withFlash('Cambios guardados'))
            }}
          />
        </>
      )}
    </>
  )
}

function StatusActions({ device, onChange }: { device: Device; onChange: () => void }) {
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  const run = async (action: (id: string) => Promise<Device>) => {
    setBusy(true)
    try {
      await action(device.id)
      onChange()
    } finally {
      setBusy(false)
      setConfirming(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <StatusBadge status={device.status} unpriced={!device.price} />
      {isSellable(device) && !confirming && (
        <ButtonLink to={`/ventas/nueva?equipo=${device.id}`}>
          <Receipt className="size-4" aria-hidden />
          Vender
        </ButtonLink>
      )}
      {device.status === 'available' &&
        (confirming ? (
          <>
            <Button variant="ghost" onClick={() => setConfirming(false)} disabled={busy}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={() => run(retireDevice)} disabled={busy}>
              Confirmar baja
            </Button>
          </>
        ) : (
          <Button variant="danger" onClick={() => setConfirming(true)}>
            <Trash2 className="size-4" aria-hidden />
            Dar de baja
          </Button>
        ))}
      {device.status === 'retired' && (
        <Button variant="secondary" onClick={() => run(restoreDevice)} disabled={busy}>
          <ArchiveRestore className="size-4" aria-hidden />
          Reactivar
        </Button>
      )}
    </div>
  )
}
