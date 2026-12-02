interface Option<T extends string> {
  value: T
  label: string
}

interface SegmentedProps<T extends string> {
  label: string
  options: readonly Option<T>[]
  value: T | null
  onChange: (value: T) => void
  className?: string
}

/** Grupo de botones de opción única, grandes y cómodos para el dedo. */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  className = '',
}: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className={`flex flex-wrap gap-2 ${className}`}>
      {options.map((option) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={`min-h-11 rounded-xl border px-4 text-sm font-medium transition-colors ${
              selected
                ? 'border-accent bg-accent/10 text-accent'
                : 'border-line text-fg-muted hover:text-fg hover:border-fg-muted/40'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
