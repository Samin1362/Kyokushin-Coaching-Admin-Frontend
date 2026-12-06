import { QueryClient } from '@tanstack/react-query'

import { ApiError } from '@/api/client'

/**
 * One query client for the application.
 *
 * Retrying a 4xx is pointless and makes a forbidden page take four times as
 * long to say so — only genuine server and network failures are retried.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
          return false
        }
        return failureCount < 2
      },
    },
    mutations: {
      retry: false,
    },
  },
})
