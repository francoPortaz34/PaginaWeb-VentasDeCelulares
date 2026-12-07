import { lazy, Suspense, useRef, useState } from 'react'

const Iphone3D = lazy(() => import('./iphone3d/Iphone3D'))

/** Indica si el navegador puede dibujar en 3D (WebGL 2). */
function supportsWebGL(): boolean {
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}

/**
 * Lugar que ocupa el iPhone 3D de la pantalla de ingreso: resplandor dorado y
 * sombra. El modelo (dibujo propio, sin logo de Apple) sube desde abajo de la
 * pantalla girando y queda flotando sobre este rectángulo.
 */
export function IphoneShowcase({ className = '' }: { className?: string }) {
  const anchor = useRef<HTMLDivElement>(null)
  const [webgl] = useState(supportsWebGL)

  return (
    <div ref={anchor} className={`relative aspect-[706/1466] ${className}`} aria-hidden>
      <div className="phone-glow bg-accent/25 absolute -inset-10 -z-[6] rounded-full blur-3xl" />
      <div className="phone-shadow absolute -bottom-8 left-1/2 -z-[6] h-6 w-3/4 -translate-x-1/2 rounded-full bg-black/70 blur-xl" />
      {webgl && (
        <Suspense fallback={null}>
          <Iphone3D anchor={anchor} />
        </Suspense>
      )}
    </div>
  )
}
