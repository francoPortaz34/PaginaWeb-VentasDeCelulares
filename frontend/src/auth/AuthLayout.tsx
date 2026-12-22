import type { ReactNode } from 'react'
import { DocumentTitle } from '../components/DocumentTitle'
import { IphoneMark } from '../components/IphoneMark'
import { IphoneShowcase } from '../components/IphoneShowcase'

/**
 * Marco de las pantallas de ingreso: tarjeta centrada sobre fondo negro con
 * resplandores dorados en movimiento. Con `showcase`, el iPhone animado entra
 * al costado del formulario (arriba en el celular) y la tarjeta aparece después.
 */
export function AuthLayout({
  title,
  description,
  showcase = false,
  children,
}: {
  title: string
  description?: string
  showcase?: boolean
  children: ReactNode
}) {
  return (
    <main className="relative isolate flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10">
      <DocumentTitle title={title} />
      <Backdrop />
      <div className="flex w-full max-w-4xl flex-col items-center gap-10 lg:flex-row lg:justify-center lg:gap-24">
        {showcase && <IphoneShowcase className="h-44 shrink-0 sm:h-60 lg:h-[min(540px,78dvh)]" />}
        <div className={`w-full max-w-sm ${showcase ? 'enter-up-late' : 'enter-up'}`}>
          <div className="mb-8 flex flex-col items-center text-center">
            {!showcase && <IphoneMark className="text-fg/85 mb-6 h-16" />}
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {description && <p className="text-fg-muted mt-2 text-sm">{description}</p>}
          </div>
          <div className="border-line bg-surface/90 rounded-2xl border p-6 backdrop-blur">
            {children}
          </div>
        </div>
      </div>
    </main>
  )
}

/** Dos resplandores dorados, muy tenues, que se desplazan lento. */
function Backdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden>
      <div className="backdrop-glow bg-accent/10 absolute -top-1/4 -left-1/4 size-[70vmax] rounded-full blur-3xl" />
      <div className="backdrop-glow-alt bg-accent/5 absolute -right-1/4 -bottom-1/3 size-[60vmax] rounded-full blur-3xl" />
    </div>
  )
}
