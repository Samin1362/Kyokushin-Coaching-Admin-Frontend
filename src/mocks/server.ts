import { setupServer } from 'msw/node'

import { handlers } from './handlers'

/** The Node-side mock backend, for Vitest. Same handlers as the browser. */
export const server = setupServer(...handlers)
