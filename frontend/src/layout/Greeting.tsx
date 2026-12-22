import { useMe } from '../auth/context'
import { ChristmasHat } from './ChristmasHat'

/** Gorrito de Navidad sobre el saludo: poner en `false` para quitarlo. */
const SHOW_CHRISTMAS_HAT = true

export function Greeting() {
  const { name } = useMe()

  return (
    // El gorro va fuera del <p> porque `truncate` recorta lo que sobresale.
    <div className="relative min-w-0">
      {SHOW_CHRISTMAS_HAT && (
        <ChristmasHat className="pointer-events-none absolute -top-1 -left-[7px] w-[18px] -rotate-12" />
      )}
      <p className="truncate text-lg font-semibold tracking-tight">
        Hola, <span className="text-accent">{name}</span>
      </p>
    </div>
  )
}
