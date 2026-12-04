import type { ReactNode } from 'react'
import { IphoneMark } from '../components/IphoneMark'

/** Marco de las pantallas de ingreso: tarjeta centrada sobre fondo negro. */
export function AuthLayout({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <IphoneMark className="text-fg/85 mb-6 h-16" />
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {description && <p className="text-fg-muted mt-2 text-sm">{description}</p>}
        </div>
        <div className="border-line bg-surface rounded-2xl border p-6">{children}</div>
      </div>
    </main>
  )
}
