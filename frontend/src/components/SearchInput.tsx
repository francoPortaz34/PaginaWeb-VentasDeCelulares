import { Search } from 'lucide-react'
import { INPUT_CLASS } from './Field'

interface SearchInputProps {
  value: string
  onChange: (value: string) => void
  placeholder: string
  className?: string
}

export function SearchInput({ value, onChange, placeholder, className = '' }: SearchInputProps) {
  return (
    <label className={`relative block ${className}`}>
      <span className="sr-only">Buscar</span>
      <Search
        className="text-fg-muted pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2"
        aria-hidden
      />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={`${INPUT_CLASS} pl-12`}
      />
    </label>
  )
}
