import { Outlet } from 'react-router'
import { BottomNav } from './BottomNav'
import { Greeting } from './Greeting'
import { Sidebar } from './Sidebar'

export function AppLayout() {
  return (
    <div className="min-h-dvh md:pl-64">
      <Sidebar />

      <header className="border-line bg-surface border-b px-4 py-4 md:hidden">
        <Greeting />
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 md:px-10 md:pt-10 md:pb-10">
        <Outlet />
      </main>

      <BottomNav />
    </div>
  )
}
