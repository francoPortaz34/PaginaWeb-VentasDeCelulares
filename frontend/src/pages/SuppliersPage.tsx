import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'

/** Sección reservada: se desarrolla más adelante. */
export function SuppliersPage() {
  return (
    <>
      <PageHeader
        title="Proveedores"
        description="Las personas y empresas a las que les comprás equipos."
      />
      <EmptyState message="Esta sección está en desarrollo." />
    </>
  )
}
