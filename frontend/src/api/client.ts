import { accessToken, supabase } from '../auth/supabase'
import { clearCache } from '../lib/queryCache'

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

async function send(method: string, path: string, body?: unknown): Promise<Response> {
  const token = await accessToken()
  const response = await fetch(`/api${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  // La API ya no acepta la sesión (vencida o revocada): se vuelve al ingreso.
  if (response.status === 401 && token) await supabase.auth.signOut()
  if (!response.ok) throw await toApiError(response)
  // Un cambio deja desactualizado lo que se leyó antes.
  if (method !== 'GET') clearCache()
  return response
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await send(method, path, body)
  // 204: la acción se hizo y no hay nada que devolver (por ejemplo, una baja).
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export function getJson<T>(path: string): Promise<T> {
  return request<T>('GET', path)
}

/** Archivo (por ejemplo, un PDF) con la sesión del usuario. */
export async function getBlob(path: string): Promise<Blob> {
  return (await send('GET', path)).blob()
}

export function postJson<T>(path: string, body?: unknown): Promise<T> {
  return request<T>('POST', path, body)
}

export function putJson<T>(path: string, body: unknown): Promise<T> {
  return request<T>('PUT', path, body)
}
