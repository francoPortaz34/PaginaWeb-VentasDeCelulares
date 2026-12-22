import { NavLink } from 'react-router'
import { navItemsFor } from '../app/navigation'
import { useMe } from '../auth/context'
import { DollarRateBadge } from '../exchange-rates/DollarRateBadge'
import { IphoneMark } from '../components/IphoneMark'
import { Greeting } from './Greeting'
import { SignOutButton } from './SignOutButton'

export function Sidebar() {
  const me = useMe()

  return (
    <aside className="border-line bg-surface fixed inset-y-0 left-0 hidden w-64 [scrollbar-width:thin] flex-col overflow-y-auto border-r md:flex">
      <div className="border-line border-b px-6 py-7">
        <IphoneMark className="text-fg-muted mb-4 h-8" />
        <p className="text-fg-muted mb-1.5 text-xs font-medium tracking-[0.2em] uppercase">
          Bienvenido
        </p>
        <Greeting />
      </div>

      <nav aria-label="Principal" className="flex flex-1 flex-col gap-1 p-3">
        {navItemsFor(me).map(({ path, label, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            className={({ isActive }) =>
              `relative flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-surface-raised text-accent before:bg-accent before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full'
                  : 'text-fg-muted hover:bg-surface-raised hover:text-fg'
              }`
            }
          >
            <Icon className="size-5" aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="flex flex-col gap-2 p-3">
        <DollarRateBadge />
        <SignOutButton />
      </div>
    </aside>
  )
}
