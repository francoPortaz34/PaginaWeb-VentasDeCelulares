import { useNavigate, useSearchParams } from 'react-router'
import { PageHeader } from '../components/PageHeader'
import { getDevice, type Device } from '../devices/api'
import { isSellable } from '../devices/format'
import { useAsync } from '../lib/useAsync'
import { registerSale } from '../sales/api'
import { emptySaleValues } from '../sales/form'
import { SaleForm } from '../sales/SaleForm'
import { withFlash } from '../layout/flash'

export function NewSalePage() {
  const navigate = useNavigate()
  // ?equipo=<id> cuando se vende desde la ficha del equipo.
  const deviceId = useSearchParams()[0].get('equipo')
  const { state } = useAsync<Device | null>(
    () => (deviceId ? getDevice(deviceId) : Promise.resolve(null)),
    deviceId ?? '',
  )

  if (state.status === 'loading') {
    return <div className="bg-surface h-64 animate-pulse rounded-2xl" />
  }

  const preselected =
    state.status === 'ready' && state.data && isSellable(state.data) ? state.data : null

  return (
    <>
      <PageHeader
        title="Nueva venta"
        description="El equipo pasa a vendido y el cliente queda registrado."
      />
      <SaleForm
        initialValues={emptySaleValues(preselected)}
        onSubmit={async (data) => {
          const sale = await registerSale(data)
          navigate(`/ventas/${sale.id}`, withFlash('Venta registrada', { replace: true }))
        }}
      />
    </>
  )
}
