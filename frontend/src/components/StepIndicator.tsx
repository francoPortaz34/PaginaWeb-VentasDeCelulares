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
            {/* La barra dorada se llena de izquierda a derecha al avanzar. */}
            <span className="bg-line h-1 overflow-hidden rounded-full">
              <span
                className={`bg-accent block h-full origin-left rounded-full transition-transform duration-500 ease-out motion-reduce:transition-none ${
                  index <= current ? 'scale-x-100' : 'scale-x-0'
                }`}
              />
            </span>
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
