import { Outlet } from 'react-router'
import { BottomNav } from './BottomNav'
import { Greeting } from './Greeting'
import { SignOutButton } from './SignOutButton'
import { Sidebar } from './Sidebar'

export function AppLayout() {
  return (
    <div className="min-h-dvh md:pl-64">
      <Sidebar />

      <header className="border-line bg-surface flex items-center justify-between gap-3 border-b py-2 pr-1 pl-4 md:hidden">
        <Greeting />
        <SignOutButton compact />
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 md:px-10 md:pt-10 md:pb-10">
        <Outlet />
      </main>

      <BottomNav />
    </div>
  )
}
