import { useEffect, useRef, type RefObject } from 'react'
import { createIphoneScene } from './scene'

/**
 * Canvas de pantalla completa (detrás del contenido) donde se dibuja el iPhone
 * 3D sobre el rectángulo de `anchor`. Se carga aparte para que Three.js solo
 * se descargue en la pantalla de ingreso.
 */
export default function Iphone3D({ anchor }: { anchor: RefObject<HTMLElement | null> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (!canvasRef.current || !anchor.current) return
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    return createIphoneScene(canvasRef.current, anchor.current, { reducedMotion })
  }, [anchor])

  return <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 -z-[5] size-full" />
}
