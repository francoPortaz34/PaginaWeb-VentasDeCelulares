import { useNavigate } from 'react-router'
import { PageHeader } from '../components/PageHeader'
import { withFlash } from '../layout/flash'
import { createSupplier } from '../suppliers/api'
import { emptySupplierValues } from '../suppliers/form'
import { SupplierForm } from '../suppliers/SupplierForm'

export function NewSupplierPage() {
  const navigate = useNavigate()

  return (
    <>
      <PageHeader
        title="Nuevo proveedor"
        description="Si ya le debés plata, anotala acá. Se suma a los gastos cuando la pagues."
      />
      <SupplierForm
        initialValues={emptySupplierValues()}
        submitLabel="Guardar proveedor"
        allowDebt
        onSubmit={async (data, debt) => {
          const supplier = await createSupplier({ ...data, debt })
          navigate(`/proveedores/${supplier.id}`, withFlash('Proveedor guardado'))
        }}
      />
    </>
  )
}
