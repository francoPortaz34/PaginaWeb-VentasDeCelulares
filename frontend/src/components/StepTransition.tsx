import { useState, type ReactNode } from 'react'

/**
 * Contenido de un paso de formulario: al cambiar de paso entra deslizándose
 * desde el lado hacia el que se avanza (o se vuelve).
 */
export function StepTransition({ step, children }: { step: number; children: ReactNode }) {
  const [previous, setPrevious] = useState(step)
  const [back, setBack] = useState(false)
  if (step !== previous) {
    setBack(step < previous)
    setPrevious(step)
  }
  return (
    <div key={step} className={back ? 'enter-step-back' : 'enter-step'}>
      {children}
    </div>
  )
}
