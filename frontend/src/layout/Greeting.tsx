import { useCurrentUser } from '../auth/useCurrentUser'

export function Greeting() {
  const { name } = useCurrentUser()

  return (
    <p className="text-lg font-semibold tracking-tight">
      Hola, <span className="text-accent">{name}</span>
    </p>
  )
}
