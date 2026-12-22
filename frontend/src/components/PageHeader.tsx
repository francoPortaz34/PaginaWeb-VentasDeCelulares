import { DocumentTitle } from './DocumentTitle'

interface PageHeaderProps {
  title: string
  description?: string
}

export function PageHeader({ title, description }: PageHeaderProps) {
  return (
    <header className="mb-8">
      <DocumentTitle title={title} />
      <h1 className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
      {description && <p className="text-fg-muted mt-2 text-sm">{description}</p>}
    </header>
  )
}
