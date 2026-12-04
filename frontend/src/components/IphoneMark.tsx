/**
 * Símbolo de la app: silueta minimalista de un iPhone (cuerpo redondeado, isla
 * dinámica y botones laterales). Dibujo propio, no el logo de Apple. Toma el
 * color del texto (`currentColor`): se usa en blanco o gris.
 */
export function IphoneMark({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 52 100"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      aria-hidden
      className={className}
    >
      {/* Botones: acción y volumen a la izquierda, encendido a la derecha. */}
      <path d="M2.5 22v6M2.5 33v9M2.5 45v9M49.5 30v14" strokeWidth="2" />
      <rect x="5" y="2" width="42" height="96" rx="10" strokeWidth="2.5" />
      <rect x="20" y="8" width="12" height="4" rx="2" fill="currentColor" stroke="none" />
    </svg>
  )
}
