import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { formatIsoDate, formatMoney, type Currency } from '../lib/format'
import { hasMovements, niceTicks, type BalancePoint } from './balance'

const HEIGHT = 240
const MARGIN = { top: 12, right: 12, bottom: 28, left: 72 }

function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    if (!ref.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return { ref, width }
}

const dayMonth = (iso: string) => formatIsoDate(iso).slice(0, 5)

/** La última fecha siempre se muestra; las intermedias pegadas a ella, no. */
function showDateLabel(i: number, count: number, every: number): boolean {
  if (i === count - 1) return true
  return i % every === 0 && count - 1 - i >= every
}

/**
 * Balance acumulado (cobrado − invertido − gastos) día a día: sube con las ventas y
 * baja con los equipos que ingresan y los gastos. Por encima del cero la línea es
 * verde (ganando); por debajo, roja (falta recuperar). Los días con movimientos
 * llevan un punto.
 */
export function BalanceChart({ points, currency }: { points: BalancePoint[]; currency: Currency }) {
  const { ref, width } = useElementWidth<HTMLDivElement>()
  const [active, setActive] = useState<number | null>(null)
  const clipId = useId()
  const compact = new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1,
  })

  const balances = points.map((p) => p.balance)
  const ticks = niceTicks(Math.min(...balances), Math.max(...balances))
  const [low, high] = [ticks[0], ticks[ticks.length - 1]]
  const innerWidth = Math.max(width - MARGIN.left - MARGIN.right, 0)
  const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom

  const x = (i: number) =>
    MARGIN.left + (points.length > 1 ? (i / (points.length - 1)) * innerWidth : innerWidth / 2)
  const y = (value: number) =>
    MARGIN.top + (high === low ? innerHeight / 2 : ((high - value) / (high - low)) * innerHeight)
  const zeroY = y(0)

  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.balance)}`).join(' ')
  const area = `${line} L${x(points.length - 1)},${zeroY} L${x(0)},${zeroY} Z`
  // Una fecha cada ~72px como mínimo, para que no se superpongan.
  const labelEvery = Math.max(
    1,
    Math.ceil(points.length / Math.max(2, Math.floor(innerWidth / 72))),
  )

  const pickIndex = (event: PointerEvent<SVGRectElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const ratio = (event.clientX - bounds.left) / bounds.width
    setActive(Math.round(Math.min(Math.max(ratio, 0), 1) * (points.length - 1)))
  }

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    event.preventDefault()
    setActive((current) =>
      Math.min(Math.max((current ?? (step > 0 ? -1 : points.length)) + step, 0), points.length - 1),
    )
  }

  const point = active === null ? null : points[active]

  return (
    <div ref={ref} className="relative">
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="img"
          aria-label="Balance acumulado de lo cobrado menos lo invertido y los gastos, día por día. Usá las flechas para recorrer los días."
          tabIndex={0}
          onKeyDown={onKeyDown}
          onBlur={() => setActive(null)}
          className="block outline-none"
        >
          <defs>
            <clipPath id={`${clipId}-up`}>
              <rect x={0} y={0} width={width} height={zeroY} />
            </clipPath>
            <clipPath id={`${clipId}-down`}>
              <rect x={0} y={zeroY} width={width} height={HEIGHT - zeroY} />
            </clipPath>
          </defs>

          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={MARGIN.left}
                x2={width - MARGIN.right}
                y1={y(tick)}
                y2={y(tick)}
                className={tick === 0 ? 'stroke-fg-muted/50' : 'stroke-line'}
                strokeWidth={1}
              />
              <text
                x={MARGIN.left - 10}
                y={y(tick)}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-fg-muted text-[11px] tabular-nums"
              >
                {compact.format(tick)}
              </text>
            </g>
          ))}

          {points.map(
            (p, i) =>
              showDateLabel(i, points.length, labelEvery) && (
                <text
                  key={p.day}
                  x={x(i)}
                  y={HEIGHT - 8}
                  textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}
                  className="fill-fg-muted text-[11px] tabular-nums"
                >
                  {dayMonth(p.day)}
                </text>
              ),
          )}

          <g clipPath={`url(#${clipId}-up)`} className="fill-success stroke-success">
            <path d={area} fillOpacity={0.1} stroke="none" />
            <path
              key={line} // Vuelve a dibujarse cuando cambian los datos.
              d={line}
              pathLength={1}
              fill="none"
              className="draw-line"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </g>
          <g clipPath={`url(#${clipId}-down)`} className="fill-danger stroke-danger">
            <path d={area} fillOpacity={0.1} stroke="none" />
            <path
              key={line} // Vuelve a dibujarse cuando cambian los datos.
              d={line}
              pathLength={1}
              fill="none"
              className="draw-line"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </g>

          <g pointerEvents="none">
            {points.map(
              (p, i) =>
                hasMovements(p.today) && (
                  <circle
                    key={p.day}
                    cx={x(i)}
                    cy={y(p.balance)}
                    r={3}
                    className={`stroke-surface ${p.balance >= 0 ? 'fill-success' : 'fill-danger'}`}
                    strokeWidth={1.5}
                  />
                ),
            )}
          </g>

          {point && active !== null && (
            <g pointerEvents="none">
              <line
                x1={x(active)}
                x2={x(active)}
                y1={MARGIN.top}
                y2={MARGIN.top + innerHeight}
                className="stroke-fg-muted/40"
                strokeWidth={1}
              />
              <circle
                cx={x(active)}
                cy={y(point.balance)}
                r={5}
                strokeWidth={2}
                className={`stroke-surface ${point.balance >= 0 ? 'fill-success' : 'fill-danger'}`}
              />
            </g>
          )}

          {/* Zona de puntero más grande que la línea: el cursor solo busca el día. */}
          <rect
            x={MARGIN.left}
            y={MARGIN.top}
            width={innerWidth}
            height={innerHeight}
            fill="transparent"
            onPointerMove={pickIndex}
            onPointerDown={pickIndex}
            onPointerLeave={() => setActive(null)}
          />
        </svg>
      )}

      {point && active !== null && (
        <Tooltip
          point={point}
          currency={currency}
          left={Math.min(Math.max(x(active) - 100, 0), Math.max(width - 200, 0))}
        />
      )}
    </div>
  )
}

function Tooltip({
  point,
  currency,
  left,
}: {
  point: BalancePoint
  currency: Currency
  left: number
}) {
  const up = point.balance >= 0
  const { collected, invested, spent } = point.today
  const moves = [
    { label: 'Ventas', sign: '+', value: collected, color: 'text-success' },
    { label: 'Equipos', sign: '−', value: invested, color: 'text-danger' },
    { label: 'Gastos', sign: '−', value: spent, color: 'text-danger' },
  ].filter((move) => move.value !== 0)

  return (
    <div
      role="status"
      className="border-line bg-canvas pointer-events-none absolute top-0 w-[200px] rounded-xl border p-3 text-xs shadow-lg shadow-black/40"
      style={{ left }}
    >
      <p className="text-fg-muted">{formatIsoDate(point.day)}</p>
      {moves.length === 0 ? (
        <p className="text-fg-muted mt-1">Sin movimientos</p>
      ) : (
        <dl className="mt-1 grid grid-cols-[1fr_auto] gap-y-1">
          {moves.map(({ label, sign, value, color }) => (
            <div key={label} className="contents">
              <dt className="text-fg-muted">{label}</dt>
              <dd className={`text-right font-medium tabular-nums ${color}`}>
                {sign} {formatMoney(value, currency)}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <div className="border-line mt-2 border-t pt-2">
        <p className="text-fg-muted">Balance acumulado</p>
        <p className={`text-sm font-semibold tabular-nums ${up ? 'text-success' : 'text-danger'}`}>
          {formatMoney(point.balance, currency)}
        </p>
      </div>
    </div>
  )
}
