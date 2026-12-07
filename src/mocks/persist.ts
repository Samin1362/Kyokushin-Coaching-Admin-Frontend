import type { Db } from './db'

/**
 * Keeping the mock database across page loads.
 *
 * MSW's database lives in page memory, so without this a branch you register
 * is gone on refresh. A registration form that appears to work and then
 * loses the branch is worse than no registration form, so the state is
 * mirrored into localStorage (plan.md §10B.7).
 *
 * Two things this is NOT:
 *
 * 1. A backend. It is a demo prop, so the school can be shown a working
 *    thing before Phase 6 exists. The whole file is DELETED in Phase 12,
 *    not migrated.
 * 2. Enabled in tests. `enablePersistence` is called by the browser entry
 *    only. A test suite that inherited the previous run's state would be
 *    worse than no test suite, and `resetDb` deliberately knows nothing
 *    about storage.
 */

/**
 * Bump this on ANY change to the seeded shape.
 *
 * A stored database written against an older shape is discarded rather than
 * migrated. Half-upgraded demo data produces bugs that look exactly like
 * product faults — a missing `branchId`, a charge with no due date — and
 * cost hours to trace back to a stale localStorage key.
 */
const SCHEMA_VERSION = 1
const STORAGE_KEY = 'kyokushin.mockdb'

interface Envelope {
  readonly version: number
  readonly db: Db
}

/**
 * `localStorage`, not `sessionStorage`.
 *
 * Deliberately different from the SESSION, which dies with the tab on
 * purpose. The data has to outlive the tab or persistence buys nothing; the
 * login still should not.
 */
function storage(): Storage | null {
  try {
    return window.localStorage
  } catch {
    /* Private browsing and blocked third-party storage both throw on access
     * rather than returning null. The app must still run, just without
     * remembering anything. */
    return null
  }
}

export function loadDb(): Db | null {
  const store = storage()
  if (!store) return null

  try {
    const raw = store.getItem(STORAGE_KEY)
    if (!raw) return null

    const parsed = JSON.parse(raw) as Partial<Envelope>
    if (parsed.version !== SCHEMA_VERSION || !parsed.db) {
      /* Wrong shape: drop it and start from the seed. */
      store.removeItem(STORAGE_KEY)
      return null
    }

    const db = parsed.db
    /* A shallow sanity check, because hand-edited or truncated storage must
     * reseed rather than crash the app on boot. */
    if (!Array.isArray(db.branches) || !Array.isArray(db.students)) {
      store.removeItem(STORAGE_KEY)
      return null
    }
    return db
  } catch {
    store.removeItem(STORAGE_KEY)
    return null
  }
}

export function saveDb(db: Db): void {
  const store = storage()
  if (!store) return
  try {
    const envelope: Envelope = { version: SCHEMA_VERSION, db }
    store.setItem(STORAGE_KEY, JSON.stringify(envelope))
  } catch {
    /* Over quota, or storage disabled mid-session. Losing the mirror is
     * recoverable; throwing out of a request handler is not. */
  }
}

/** Forget everything stored and fall back to the seed on next load. */
export function clearStoredDb(): void {
  storage()?.removeItem(STORAGE_KEY)
}
