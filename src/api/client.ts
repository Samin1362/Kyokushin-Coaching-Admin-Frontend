import { API_URL } from '@/env'
import { clearSession, readSession } from '@/auth/session'

/**
 * The HTTP client.
 *
 * Every request in the app goes through here, so the bearer token, the error
 * shape and the 401 handling exist exactly once. Against MSW in Phase 2 and
 * against the real backend from Phase 12 — neither the features nor this file
 * change when that swap happens.
 */

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  /** Field-level messages, keyed by form field name. */
  readonly fieldErrors: Readonly<Record<string, string>>

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors: Readonly<Record<string, string>> = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

interface ErrorBody {
  error?: { code?: string; message?: string; fields?: Record<string, string> }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  /** Query parameters. Undefined and empty values are dropped. */
  params?: Record<string, string | number | boolean | undefined | null>
  signal?: AbortSignal
}

function buildUrl(path: string, params: RequestOptions['params']): string {
  const url = new URL(`${API_URL}${path}`, window.location.origin)
  for (const [key, value] of Object.entries(params ?? {})) {
    if (value === undefined || value === null || value === '') continue
    url.searchParams.set(key, String(value))
  }
  return url.toString()
}

export async function request<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = 'GET', body, params, signal } = options
  const session = readSession()

  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (session) headers['Authorization'] = `Bearer ${session.token}`

  let response: Response
  try {
    response = await fetch(buildUrl(path, params), {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      ...(signal ? { signal } : {}),
    })
  } catch (cause) {
    /* A dead network and a 500 are different problems and deserve different
     * words — "check your connection" is useless when the server is down. */
    if (signal?.aborted) throw cause
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.')
  }

  if (response.status === 204) return undefined as T

  const text = await response.text()
  let payload: unknown = null
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = null
    }
  }

  if (!response.ok) {
    /*
     * A 401 means the session is gone, so clear it here rather than leaving a
     * dead token to fail every subsequent request. The AuthProvider notices on
     * the next read and routes to login with the attempted location kept.
     */
    if (response.status === 401) clearSession()

    const err = (payload as ErrorBody | null)?.error
    throw new ApiError(
      response.status,
      err?.code ?? 'UNKNOWN',
      err?.message ?? `Request failed with status ${response.status}`,
      err?.fields ?? {},
    )
  }

  return payload as T
}

export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'DELETE' }),
}
