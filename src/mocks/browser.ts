import { setupWorker } from 'msw/browser'

import { API_URL } from '@/env'

import { enablePersistence, persistDb } from './db'
import { handlers } from './handlers'

export const worker = setupWorker(...handlers)

/**
 * Start the mock backend.
 *
 * Awaited before React renders, so the service worker is already intercepting
 * when the first query fires — otherwise the session bootstrap races the
 * worker registration and the first request escapes to a backend that is not
 * running.
 */
export async function startMockBackend(): Promise<void> {
  /*
   * Adopt the stored database before the worker starts intercepting, so the
   * very first request already sees the persisted state rather than the seed.
   */
  enablePersistence()

  /*
   * Save after any mutating request, in one place.
   *
   * A hook on the worker rather than a call inside each handler: a handler
   * that writes three collections would otherwise save three times, and a
   * new handler that forgot the call would silently stop persisting — the
   * kind of omission nobody notices until a demo loses data.
   *
   * GET is skipped because nothing it does can change state.
   */
  worker.events.on('response:mocked', ({ request }) => {
    if (request.method !== 'GET') persistDb()
  })

  await worker.start({
    /*
     * An API call the worker does not handle is an ERROR worth shouting
     * about; everything else (modules, fonts, HMR) passes silently.
     *
     * Plain `'bypass'` hid two real faults. A query built with an empty id
     * requested `/students//fees`, matched no handler, left for the real API
     * origin — which is not running in mock mode — and surfaced as a generic
     * "Something went wrong" with nothing in the console. The same screen
     * appears whenever the service worker stops controlling the tab, with no
     * way to tell the two apart. Now the reason is in the console.
     */
    onUnhandledRequest(request, print) {
      if (request.url.startsWith(API_URL)) print.error()
    },
    quiet: true,
    serviceWorker: { url: '/mockServiceWorker.js' },
  })
}
