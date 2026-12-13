import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { getLanguage, t } from './i18n'

type Parameter = string | number | readonly string[] | null | undefined

export function queryPath(path: string, parameters: Record<string, Parameter>) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(parameters)) {
    if (value === undefined || value === null || value === '') continue
    if (typeof value === 'object') {
      for (const item of value) query.append(key, item)
    } else {
      query.set(key, String(value))
    }
  }
  const encoded = query.toString()
  return encoded ? `${path}?${encoded}` : path
}

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super()
    Object.defineProperty(this, 'message', { get: () => {
      const stock = /^Only (\d+) available for (.+)$/.exec(message)
      return stock ? t('Only {{count}} available for {{name}}', { count: Number(stock[1]), name: stock[2] }) : t(message)
    } })
    this.status = status
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}, health = false): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')
  headers.set('Accept-Language', getLanguage())
  if (options.method && options.method !== 'GET') {
    headers.set('Content-Type', 'application/json')
    headers.set('X-SmartCommerce-Action', '1')
  }
  const response = await fetch(`/api${path}`, { ...options, headers, credentials: 'same-origin' }).catch((error: unknown) => {
    if (options.signal?.aborted) throw error
    throw new ApiError(0, 'The API could not be reached.')
  })
  if (response.status === 204) return undefined as T
  const body = await response.json().catch(() => null)
  if ((!response.ok && !(health && response.status === 503 && body?.status === 'degraded')) || !body) {
    let message = typeof body?.detail === 'string' ? body.detail : null
    if (response.status === 422) {
      const issue = Array.isArray(body?.detail) ? body.detail[0] : undefined
      if (issue) message = issue.type === 'value_error' && typeof issue.msg === 'string'
        ? issue.msg.replace(/^Value error, /, '')
        : 'Check the entered values and try again.'
    }
    throw new ApiError(response.status, message ?? 'The API could not complete this request.')
  }
  return body as T
}

export function useApi<T>(
  path: string,
  { enabled = true, poll, health = false }: { enabled?: boolean; poll?: number; health?: boolean } = {},
) {
  return useQuery<T, Error>({
    queryKey: [path],
    enabled,
    refetchInterval: poll,
    queryFn: ({ signal }) => apiRequest<T>(path, { signal }, health),
    retry: (count, error) => count < 1 && (!(error instanceof ApiError) || error.status >= 500),
  })
}

export function useDebouncedValue<T>(value: T, delay = 250): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])

  return debounced
}
