import { useMe } from '../auth/context'

export function Greeting() {
  const { name } = useMe()

  return (
    <p className="truncate text-lg font-semibold tracking-tight">
      Hola, <span className="text-accent">{name}</span>
    </p>
  )
}
