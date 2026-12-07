import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router'
import type { FlashState } from './flash'

const VISIBLE_MS = 3000

/**
 * Aviso breve con un check dorado que se dibuja, después de guardar. Lo
 * dispara `withFlash` (en `flash.ts`); al terminar se borra del historial
 * para que no vuelva a aparecer si se recarga la página.
 */
export function SavedToast() {
  const location = useLocation()
  const navigate = useNavigate()
  const message = (location.state as FlashState | null)?.flash

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(
      () => navigate({ pathname: location.pathname, search: location.search }, { replace: true }),
      VISIBLE_MS,
    )
    return () => clearTimeout(timer)
  }, [message, location.pathname, location.search, navigate])

  if (!message) return null
  return (
    <div
      key={location.key}
      role="status"
      className="toast border-accent/30 bg-surface-raised pointer-events-none fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border py-2.5 pr-5 pl-2.5 text-sm font-medium whitespace-nowrap shadow-lg shadow-black/50 md:bottom-8"
    >
      <span className="bg-accent/15 text-accent grid size-7 place-items-center rounded-full">
        <svg viewBox="0 0 24 24" className="size-4" fill="none" aria-hidden>
          <path
            d="M5 12.5l4.5 4.5L19 7.5"
            pathLength={1}
            className="toast-check"
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {message}
    </div>
  )
}
