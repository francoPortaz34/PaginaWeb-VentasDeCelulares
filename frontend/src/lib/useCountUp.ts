import { useEffect, useRef, useState } from 'react'

const DURATION_MS = 900

const easeOutCubic = (t: number) => 1 - (1 - t) ** 3

/**
 * Valor que "cuenta" hasta `target`: desde 0 la primera vez y desde el valor
 * anterior cuando cambia (por ejemplo, al refrescar datos guardados). Con
 * "reducir movimiento" devuelve el valor final directamente.
 */
export function useCountUp(target: number): number {
  const reduced = prefersReducedMotion()
  const [value, setValue] = useState(0)
  const current = useRef(0)

  useEffect(() => {
    if (reduced) return
    const from = current.current
    const start = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min((now - start) / DURATION_MS, 1)
      current.current = from + (target - from) * easeOutCubic(t)
      setValue(t === 1 ? target : current.current)
      if (t < 1) frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [target, reduced])

  return reduced ? target : value
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
