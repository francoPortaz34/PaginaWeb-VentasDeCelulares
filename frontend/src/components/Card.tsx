import type { ReactNode } from 'react'

interface CardProps {
  children: ReactNode
  className?: string
}

export function Card({ children, className = '' }: CardProps) {
  return (
    <section className={`border-line bg-surface rounded-2xl border p-5 md:p-6 ${className}`}>
      {children}
    </section>
  )
}
