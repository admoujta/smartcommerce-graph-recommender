import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { ApiError, apiRequest } from '@/lib/api'
import type { Account } from './types'

export function useSession() {
  return useQuery<Account | null, Error>({
    queryKey: ['/auth/me'],
    queryFn: async ({ signal }) => {
      try {
        return await apiRequest<Account>('/auth/me', { signal })
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null
        throw error
      }
    },
    staleTime: 0,
    retry: false,
  })
}

export function useSignOut() {
  const cache = useQueryClient()
  const navigate = useNavigate()
  return useMutation({
    mutationFn: () => apiRequest<void>('/auth/logout', { method: 'POST' }),
    onSuccess: async () => {
      await cache.cancelQueries()
      cache.removeQueries()
      cache.setQueryData(['/auth/me'], null)
      navigate('/')
    },
  })
}
