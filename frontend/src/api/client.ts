export class ApiError extends Error {
  readonly status: number

  constructor(status: number) {
    super(`La API respondió ${status}`)
    this.status = status
  }
}

export async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`/api${path}`, { headers: { Accept: 'application/json' } })
  if (!response.ok) throw new ApiError(response.status)
  return response.json() as Promise<T>
}
