import { useId, type ReactNode } from 'react'

export const INPUT_CLASS =
  'border-line bg-canvas text-fg placeholder:text-fg-muted/50 focus:border-accent min-h-12 w-full rounded-xl border px-4 text-base outline-none transition-colors aria-invalid:border-danger'

interface FieldProps {
  label: string
  error?: string | null
  hint?: ReactNode
  /** Recibe el id para el control y el id de la ayuda/error, para enlazarlos con aria. */
  children: (ids: { id: string; describedBy: string }) => ReactNode
}

/** Etiqueta, control y mensaje de ayuda o error, accesibles. */
export function Field({ label, error, hint, children }: FieldProps) {
  const id = useId()
  const describedBy = `${id}-help`

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children({ id, describedBy })}
      <div id={describedBy} className="min-h-5 text-xs" aria-live="polite">
        {error ? (
          <span className="text-danger">{error}</span>
        ) : (
          <span className="text-fg-muted">{hint}</span>
        )}
      </div>
    </div>
  )
}
