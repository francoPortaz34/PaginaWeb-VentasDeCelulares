import { Outlet, useLocation } from 'react-router'
import { IphoneMark } from '../components/IphoneMark'
import { DollarRatePill } from '../exchange-rates/DollarRateBadge'
import { BillingBanner } from './BillingBanner'
import { BottomNav } from './BottomNav'
import { Greeting } from './Greeting'
import { SavedToast } from './SavedToast'
import { SignOutButton } from './SignOutButton'
import { Sidebar } from './Sidebar'

export function AppLayout() {
  const { pathname } = useLocation()

  return (
    <div className="min-h-dvh md:pl-64">
      <Sidebar />

      <header className="border-line bg-surface flex items-center justify-between gap-3 border-b py-2 pr-1 pl-4 md:hidden">
        <div className="flex min-w-0 items-center gap-3">
          <IphoneMark className="text-fg-muted h-6 shrink-0" />
          <Greeting />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <DollarRatePill />
          <SignOutButton compact />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 md:px-10 md:pt-10 md:pb-10">
        <BillingBanner />
        {/* La clave hace que cada pantalla nueva entre con su animación. */}
        <div key={pathname} className="enter-page">
          <Outlet />
        </div>
      </main>

      <BottomNav />
      <SavedToast />
    </div>
  )
}
