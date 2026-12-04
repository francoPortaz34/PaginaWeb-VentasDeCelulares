import { NavLink } from 'react-router'
import { navItemsFor } from '../app/navigation'
import { useMe } from '../auth/context'

export function BottomNav() {
  const items = navItemsFor(useMe())

  return (
    <nav
      aria-label="Principal"
      className="border-line bg-surface/95 fixed inset-x-0 bottom-0 z-10 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      {/* Cada ítem ocupa lo que mide su texto y el resto se reparte: así entran los largos. */}
      <ul className="flex">
        {items.map(({ path, label, icon: Icon }) => (
          <li key={path} className="flex-auto">
            <NavLink
              to={path}
              end={path === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium tracking-tight transition-colors min-[420px]:text-[11px] min-[420px]:tracking-normal ${
                  isActive ? 'text-accent' : 'text-fg-muted hover:text-fg'
                }`
              }
            >
              <Icon className="size-6" aria-hidden />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
