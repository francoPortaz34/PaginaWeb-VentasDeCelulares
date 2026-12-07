import type { NavigateOptions } from 'react-router'

export interface FlashState {
  flash?: string
}

/** Opciones de `navigate` para mostrar un aviso al llegar, por ejemplo "Equipo guardado". */
export function withFlash(message: string, options: NavigateOptions = {}): NavigateOptions {
  return { ...options, state: { flash: message } satisfies FlashState }
}
