export type Profile = { id: number; name: string; email: string; role: 'EMPLOYEE' | 'ADMIN' | 'TECHNICIAN' }
export type Page<T> = { items: T[]; page: number; totalPages: number; totalElements: number }
export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function api<T>(path: string, method = 'GET', input?: object): Promise<T> {
  const headers = new Headers({ Accept: 'application/json, application/problem+json' })
  if (method !== 'GET') {
    const csrf = await api<{ headerName: string; token: string }>('/auth/csrf')
    headers.set(csrf.headerName, csrf.token)
  }
  const form = input instanceof URLSearchParams
  if (input && !form) headers.set('Content-Type', 'application/json')
  const res = await fetch('/api/v1' + path, {
    method, headers, credentials: 'same-origin', cache: 'no-store',
    signal: AbortSignal.timeout(15000),
    body: form ? input : JSON.stringify(input),
  }).catch(() => { throw new ApiError(0, 'Unable to reach AssetOps. Check your connection and try again.') })
  if (res.status === 204) return undefined as T
  const payload = await res.json().catch(() => null)
  if (!res.ok) {
    const messages: Record<number, string> = {
      400: 'Check the information you entered.',
      401: path === '/auth/login' ? 'Incorrect email or password.' : 'Please sign in again.',
      403: 'Access denied. Refresh the page and try again.',
      404: 'This record could not be found.',
      409: path === '/auth/register' ? 'This email is already registered. Sign in instead.' : 'The record changed. Refresh and try again.',
    }
    if (res.status === 401 && !['/auth/login', '/auth/me'].includes(path)) {
      window.dispatchEvent(new Event('session-ended'))
    }
    throw new ApiError(res.status, messages[res.status] ?? 'Service unavailable. Please try again.')
  }
  if (!payload || !('data' in payload)) throw new ApiError(502, 'Unexpected response from the server.')
  return payload.data
}

export async function currentUser() {
  try { return await api<Profile>('/auth/me') }
  catch (error) {
    if (error instanceof ApiError && error.status === 401) return null
    throw error
  }
}
