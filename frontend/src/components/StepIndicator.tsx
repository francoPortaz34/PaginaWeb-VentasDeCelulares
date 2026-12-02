interface StepIndicatorProps {
  titles: readonly string[]
  current: number
  /** Solo se puede volver a pasos ya completados. */
  onSelect: (step: number) => void
}

export function StepIndicator({ titles, current, onSelect }: StepIndicatorProps) {
  return (
    <ol
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${titles.length}, minmax(0, 1fr))` }}
      aria-label="Pasos"
    >
      {titles.map((title, index) => (
        <li key={title}>
          <button
            type="button"
            onClick={() => onSelect(index)}
            disabled={index >= current}
            aria-current={index === current ? 'step' : undefined}
            className="flex w-full flex-col gap-2 text-left disabled:cursor-default"
          >
            <span
              className={`h-1 rounded-full transition-colors ${
                index <= current ? 'bg-accent' : 'bg-line'
              }`}
            />
            <span
              className={`text-xs font-medium ${index === current ? 'text-fg' : 'text-fg-muted'}`}
            >
              <span className="hidden sm:inline">{index + 1}. </span>
              {title}
            </span>
          </button>
        </li>
      ))}
    </ol>
  )
}
