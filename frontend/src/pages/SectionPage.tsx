import { EmptyState } from '../components/EmptyState'
import { PageHeader } from '../components/PageHeader'

interface SectionPageProps {
  title: string
}

/** Pantalla provisoria para las secciones que todavía no están implementadas. */
export function SectionPage({ title }: SectionPageProps) {
  return (
    <>
      <PageHeader title={title} />
      <EmptyState message="Esta sección está en construcción." />
    </>
  )
}
