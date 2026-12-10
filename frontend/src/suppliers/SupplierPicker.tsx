import { Truck } from 'lucide-react'
import { useId, useState, type KeyboardEvent } from 'react'
import { INPUT_CLASS } from '../components/Field'
import { useAsync } from '../lib/useAsync'
import { listSuppliers } from './api'
import { matchSuppliers } from './form'

interface SupplierPickerProps {
  id: string
  describedBy: string
  value: string
  onChange: (value: string) => void
}

/**
 * Campo de proveedor: al tocarlo muestra los proveedores registrados y los filtra
 * mientras se escribe. También acepta un nombre que no esté registrado.
 */
export function SupplierPicker({ id, describedBy, value, onChange }: SupplierPickerProps) {
  const listId = useId()
  const { state } = useAsync(() => listSuppliers(), '', 'proveedores')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)

  const names = state.status === 'ready' ? state.data.map((supplier) => supplier.name) : []
  const options = matchSuppliers(names, value)
  const visible = open && options.length > 0

  const choose = (name: string) => {
    onChange(name)
    setOpen(false)
    setActive(-1)
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((current) => (current + step + options.length) % Math.max(options.length, 1))
    } else if (event.key === 'Enter' && visible && active >= 0) {
      event.preventDefault()
      choose(options[active])
    } else if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div className="relative">
      <input
        id={id}
        role="combobox"
        aria-expanded={visible}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={visible && active >= 0 ? `${listId}-${active}` : undefined}
        aria-describedby={describedBy}
        value={value}
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        autoComplete="off"
        placeholder={names.length ? 'Elegí uno o escribí otro nombre' : 'Nombre del proveedor'}
        className={INPUT_CLASS}
      />
      {visible && (
        <ul
          id={listId}
          role="listbox"
          className="border-line bg-surface-raised absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-xl border py-1 shadow-xl"
        >
          {options.map((name, index) => (
            <li
              key={name}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === active}
              // mousedown en vez de click: así no se pierde el foco antes de elegir.
              onMouseDown={(e) => {
                e.preventDefault()
                choose(name)
              }}
              className={`flex min-h-11 cursor-pointer items-center gap-3 px-4 text-sm ${
                index === active ? 'bg-accent/10 text-accent' : 'hover:bg-surface'
              }`}
            >
              <Truck className="text-fg-muted size-4 shrink-0" aria-hidden />
              <span className="truncate">{name}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
