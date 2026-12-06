import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router'

import { AuthProvider } from '@/auth/AuthProvider'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'

import { queryClient } from './queryClient'
import { router } from './router'

/**
 * Provider order is load-bearing.
 *
 * Query sits OUTSIDE Auth so that signing out can clear the cache, and Auth
 * outside the router so every route and guard reads one session. Tooltip is
 * outermost of the three because both shells and the gallery need it.
 */
export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        {/*
         * One provider for every tooltip in the app. Radix requires it above
         * any Tooltip, and mounting a provider per tooltip means each one
         * keeps its own open/close timers — so moving between two adjacent
         * info icons re-triggers the full delay instead of opening instantly.
         */}
        <TooltipProvider delayDuration={300}>
          <RouterProvider router={router} />
          <Toaster />
        </TooltipProvider>
      </AuthProvider>
    </QueryClientProvider>
  )
}
