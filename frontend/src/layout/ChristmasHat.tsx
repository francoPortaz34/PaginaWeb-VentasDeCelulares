import { useId } from 'react'

/**
 * Gorrito de Navidad que se apoya sobre la "H" del saludo. Es decoración de
 * temporada: se prende y se apaga con `SHOW_CHRISTMAS_HAT` en `Greeting.tsx`.
 * Los colores (rojo vino y blanco crema) son propios del dibujo y no del tema.
 */
export function ChristmasHat({ className = '' }: { className?: string }) {
  // El saludo se muestra dos veces (menú lateral y cabecera del celular): cada
  // gorro necesita su propio id de degradado.
  const gradientId = useId()

  return (
    <svg viewBox="0 0 24 20" aria-hidden className={className}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c0283d" />
          <stop offset="1" stopColor="#7d1424" />
        </linearGradient>
      </defs>
      {/* Cuerpo del gorro, con la punta caída hacia la derecha. */}
      <path
        d="M3.5 15.5C4.5 9 8 3.5 13 3c3.6-.4 6.4 2.3 7.6 6.2-1.4-1.5-3-2.1-4.4-1.6 1.2 2.3 1.9 5 2.1 7.9z"
        fill={`url(#${gradientId})`}
      />
      {/* Ribete y pompón. */}
      <rect x="2" y="14.2" width="18.6" height="4.4" rx="2.2" fill="#f5f0e6" />
      <circle cx="20.8" cy="10.4" r="2.2" fill="#f5f0e6" />
    </svg>
  )
}
