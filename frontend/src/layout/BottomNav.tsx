import { Ellipsis, Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { CREATE_ACTIONS, navItemsFor, splitMobileNav, type NavItem } from '../app/navigation'
import { useMe } from '../auth/context'

type Sheet = 'create' | 'more'

const TAB_CLASS =
  'flex min-h-14 w-full flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors'

/**
 * Barra inferior del celular: tres secciones fijas, un botón central para las
 * altas y "Más" con el resto. En 360 px no entran cómodas las siete secciones.
 */
export function BottomNav() {
  const { primary, more } = splitMobileNav(navItemsFor(useMe()))
  const { pathname } = useLocation()
  const [open, setOpen] = useState<Sheet | null>(null)

  const close = () => setOpen(null)
  const toggle = (sheet: Sheet) => setOpen((current) => (current === sheet ? null : sheet))

  // Sin negocio activo (un administrador solo) no hay nada que crear ni agrupar.
  const hasBusiness = primary.length > 0
  const moreActive = more.some((item) => pathname.startsWith(item.path))

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Cerrar menú"
          onClick={close}
          className="fixed inset-0 z-10 bg-black/60 md:hidden"
        />
      )}

      <nav
        aria-label="Principal"
        onKeyDown={(event) => event.key === 'Escape' && close()}
        className="border-line bg-surface/95 fixed inset-x-0 bottom-0 z-20 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        {open && (
          <SheetPanel
            id="nav-sheet"
            title={open === 'create' ? 'Nueva operación' : 'Más secciones'}
            items={open === 'create' ? CREATE_ACTIONS : more}
            onPick={close}
          />
        )}

        {hasBusiness ? (
          <ul className="grid grid-cols-5 items-center">
            {primary.slice(0, 2).map((item) => (
              <Tab key={item.path} item={item} onPick={close} />
            ))}
            <li className="flex justify-center">
              <button
                type="button"
                aria-label="Nueva operación"
                aria-expanded={open === 'create'}
                aria-controls="nav-sheet"
                onClick={() => toggle('create')}
                className="bg-accent text-accent-fg hover:bg-accent-hover ring-canvas shadow-accent/30 -mt-6 flex size-14 items-center justify-center rounded-2xl shadow-lg ring-4 transition-colors"
              >
                <Plus
                  className={`size-6 transition-transform ${open === 'create' ? 'rotate-45' : ''}`}
                  aria-hidden
                />
              </button>
            </li>
            {primary.slice(2).map((item) => (
              <Tab key={item.path} item={item} onPick={close} />
            ))}
            {more.length > 0 && (
              <li>
                <button
                  type="button"
                  aria-expanded={open === 'more'}
                  aria-controls="nav-sheet"
                  onClick={() => toggle('more')}
                  className={`${TAB_CLASS} ${
                    moreActive || open === 'more' ? 'text-accent' : 'text-fg-muted hover:text-fg'
                  }`}
                >
                  <Ellipsis className="size-6" aria-hidden />
                  Más
                </button>
              </li>
            )}
          </ul>
        ) : (
          <ul className="flex">
            {more.map((item) => (
              <Tab key={item.path} item={item} onPick={close} />
            ))}
          </ul>
        )}
      </nav>
    </>
  )
}

function Tab({ item, onPick }: { item: NavItem; onPick: () => void }) {
  const { path, label, icon: Icon } = item
  return (
    <li className="flex-auto">
      <NavLink
        to={path}
        end={path === '/'}
        onClick={onPick}
        className={({ isActive }) =>
          `${TAB_CLASS} ${isActive ? 'text-accent' : 'text-fg-muted hover:text-fg'}`
        }
      >
        <Icon className="size-6" aria-hidden />
        {label}
      </NavLink>
    </li>
  )
}

interface SheetPanelProps {
  id: string
  title: string
  items: readonly NavItem[]
  onPick: () => void
}

function SheetPanel({ id, title, items, onPick }: SheetPanelProps) {
  return (
    <div
      id={id}
      className="border-line bg-surface absolute inset-x-3 bottom-full mb-3 rounded-2xl border p-2 shadow-2xl shadow-black/60"
    >
      <p className="text-fg-muted px-3 pt-2 pb-1 text-[11px] font-semibold tracking-[0.14em] uppercase">
        {title}
      </p>
      <ul>
        {items.map(({ path, label, icon: Icon }) => (
          <li key={path}>
            <Link
              to={path}
              onClick={onPick}
              className="hover:bg-surface-raised flex min-h-12 items-center gap-3 rounded-xl px-3 text-sm font-medium"
            >
              <Icon className="text-accent size-5" aria-hidden />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
