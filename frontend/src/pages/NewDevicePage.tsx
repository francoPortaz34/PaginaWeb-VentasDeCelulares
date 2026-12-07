import { useNavigate } from 'react-router'
import { PageHeader } from '../components/PageHeader'
import { createDevice } from '../devices/api'
import { DeviceForm } from '../devices/DeviceForm'
import { emptyValues } from '../devices/form'
import { withFlash } from '../layout/flash'

export function NewDevicePage() {
  const navigate = useNavigate()

  return (
    <>
      <PageHeader title="Nuevo equipo" description="El equipo queda disponible al guardarlo." />
      <DeviceForm
        initialValues={emptyValues()}
        submitLabel="Guardar equipo"
        onSubmit={async (data) => {
          await createDevice(data)
          navigate('/stock', withFlash('Equipo guardado'))
        }}
      />
    </>
  )
}
