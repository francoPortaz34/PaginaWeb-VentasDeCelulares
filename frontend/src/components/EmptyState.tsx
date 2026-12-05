import { ButtonLink } from './Button'
import { IphoneMark } from './IphoneMark'

interface EmptyStateProps {
  message: string
  /** Botón para la primera carga, cuando la lista está vacía. */
  action?: { to: string; label: string }
}

export function EmptyState({ message, action }: EmptyStateProps) {
  return (
    <div className="border-line text-fg-muted flex flex-col items-center gap-3 rounded-xl border border-dashed px-6 py-10 text-center text-sm">
      <IphoneMark className="text-fg-muted/40 h-10" />
      <p>{message}</p>
      {action && (
        <ButtonLink to={action.to} className="mt-1">
          {action.label}
        </ButtonLink>
      )}
    </div>
  )
}
