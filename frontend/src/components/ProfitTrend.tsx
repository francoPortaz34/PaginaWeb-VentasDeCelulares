const percent = new Intl.NumberFormat('es-AR', { style: 'percent', maximumFractionDigits: 1 })

interface ProfitTrendProps {
  /** Ganancia: define el color y el sentido del triángulo. */
  profit: number
  /** Ganancia sobre lo facturado, en %; null si no hubo facturación. */
  margin: number | null
}

/**
 * Triángulo verde hacia arriba si hay ganancia, rojo hacia abajo si hay pérdida,
 * con el margen sobre lo facturado. El texto oculto lo dice para lectores de pantalla.
 */
export function ProfitTrend({ profit, margin }: ProfitTrendProps) {
  if (profit === 0 && !margin) return null
  const up = profit > 0
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap tabular-nums ${
        up ? 'bg-success/10 text-success' : 'bg-danger/10 text-danger'
      }`}
      title="Ganancia sobre lo facturado"
    >
      <span aria-hidden>{up ? '▲' : '▼'}</span>
      <span className="sr-only">{up ? 'Ganancia' : 'Pérdida'}</span>
      {margin !== null && (
        <>
          {percent.format(Math.abs(margin) / 100)}
          <span className="sr-only"> sobre lo facturado</span>
        </>
      )}
    </span>
  )
}
