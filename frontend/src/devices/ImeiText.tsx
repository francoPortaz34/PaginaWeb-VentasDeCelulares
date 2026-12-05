import { imeiGroups } from './imei'

/**
 * IMEI en bloques de 2-6-6-1 con el dígito verificador resaltado. Los bloques se
 * separan con margen, no con espacios: al copiarlo quedan los 15 dígitos juntos.
 */
export function ImeiText({ value, className = '' }: { value: string; className?: string }) {
  const groups = imeiGroups(value)
  return (
    <span className={`font-mono text-xs tracking-wide ${className}`}>
      {groups.map((group, index) => (
        <span
          key={index}
          className={`${index > 0 ? 'ml-[0.6ch]' : ''} ${
            groups.length > 1 && index === groups.length - 1 ? 'text-accent' : ''
          }`}
        >
          {group}
        </span>
      ))}
    </span>
  )
}
