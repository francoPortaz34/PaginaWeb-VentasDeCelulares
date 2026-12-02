import { Link } from 'react-router'
import { PageHeader } from '../components/PageHeader'

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="Página no encontrada" description="La dirección no existe." />
      <Link to="/" className="text-accent hover:text-accent-hover text-sm font-medium">
        Volver al inicio
      </Link>
    </>
  )
}
