import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { formatIsoDate, formatMoney, type Currency } from '../lib/format'
import { niceTicks, type BalancePoint } from './balance'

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
 * Balance acumulado (cobrado - invertido) día a día. Por encima del cero la línea
 * es verde (ya se recuperó lo invertido); por debajo, roja (falta recuperar).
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
          aria-label="Balance acumulado de lo cobrado menos lo invertido, día por día"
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
              d={line}
              fill="none"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </g>
          <g clipPath={`url(#${clipId}-down)`} className="fill-danger stroke-danger">
            <path d={area} fillOpacity={0.1} stroke="none" />
            <path
              d={line}
              fill="none"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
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
          left={Math.min(Math.max(x(active) - 90, 0), Math.max(width - 180, 0))}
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
  return (
    <div
      role="status"
      className="border-line bg-canvas pointer-events-none absolute top-0 w-[180px] rounded-xl border p-3 text-xs shadow-lg shadow-black/40"
      style={{ left }}
    >
      <p className="text-fg-muted">{formatIsoDate(point.day)}</p>
      <p className="mt-1 flex items-center gap-2">
        <span className={`h-0.5 w-3 rounded-full ${up ? 'bg-success' : 'bg-danger'}`} aria-hidden />
        <span className="text-fg text-sm font-semibold tabular-nums">
          {formatMoney(point.balance, currency)}
        </span>
      </p>
      <p className="text-fg-muted">{up ? 'Recuperado' : 'Falta recuperar'}</p>
      <dl className="border-line mt-2 grid grid-cols-2 gap-y-1 border-t pt-2">
        <dt className="text-fg-muted">Cobrado</dt>
        <dd className="text-fg text-right tabular-nums">
          {formatMoney(point.collected, currency)}
        </dd>
        <dt className="text-fg-muted">Invertido</dt>
        <dd className="text-fg text-right tabular-nums">{formatMoney(point.invested, currency)}</dd>
      </dl>
    </div>
  )
}
