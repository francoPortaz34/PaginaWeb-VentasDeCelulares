export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

interface ErrorBody {
  detail?: string | { msg: string }[]
}

async function toApiError(response: Response): Promise<ApiError> {
  const body = (await response.json().catch(() => ({}))) as ErrorBody
  const detail = Array.isArray(body.detail) ? body.detail[0]?.msg : body.detail
  return new ApiError(response.status, detail ?? `La API respondió ${response.status}`)
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!response.ok) throw await toApiError(response)
  return response.json() as Promise<T>
}

export function getJson<T>(path: string): Promise<T> {
  return request<T>('GET', path)
}

export function postJson<T>(path: string, body?: unknown): Promise<T> {
  return request<T>('POST', path, body)
}

export function putJson<T>(path: string, body: unknown): Promise<T> {
  return request<T>('PUT', path, body)
}
