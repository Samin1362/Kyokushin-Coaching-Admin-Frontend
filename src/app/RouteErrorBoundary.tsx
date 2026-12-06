import { isRouteErrorResponse, useRouteError } from 'react-router'

import { ErrorState, NotFoundState } from '@/components/feedback'

/**
 * The last line of defence for a route that throws.
 *
 * A 404 from the router is a different thing from a component crashing, and
 * telling a user "something went wrong" when they simply mistyped a URL sends
 * them to support for no reason.
 */
export function RouteErrorBoundary() {
  const error = useRouteError()

  if (isRouteErrorResponse(error) && error.status === 404) {
    return (
      <div className="py-12">
        <NotFoundState />
      </div>
    )
  }

  return (
    <div className="py-12">
      <ErrorState onRetry={() => window.location.reload()} />
    </div>
  )
}
