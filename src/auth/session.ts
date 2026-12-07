import type { Branch, User } from '@/types/domain'

/**
 * Where the signed-in session lives.
 *
 * `sessionStorage`, not `localStorage`: the session dies with the tab. This is
 * a school office machine that families walk past, and a parent portal opened
 * on a shared phone. Persisting a login across browser restarts would be the
 * wrong default for both.
 *
 * Phase 7 replaces the stored token with a real JWT; the shape here is already
 * what that will look like, so only the issuer changes.
 */
const STORAGE_KEY = 'kyokushin.session'

export interface Session {
  readonly token: string
  readonly user: User
  /**
   * The branch this session acts in. Null for a parent, who has none.
   *
   * Stored with the session rather than fetched, so the shell can name the
   * branch on first paint. Which branch you are in decides whose money you
   * are about to touch; it is not a detail that may arrive late.
   */
  readonly branch: Branch | null
}

function isSession(value: unknown): value is Session {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  if (typeof candidate['token'] !== 'string') return false
  const user = candidate['user']
  if (typeof user !== 'object' || user === null) return false
  const u = user as Record<string, unknown>
  /*
   * `role` is NOT checked: roles no longer exist (plan.md §10B.5). Leaving
   * that check in rejected every session, signed everyone straight back out,
   * and looked like the console failing to render rather than a stale
   * validator.
   */
  if (typeof u['id'] !== 'string') return false
  /* A session stored before branches existed has no `branch` key. Treating it
   * as invalid signs those users out once, which is correct: their session
   * cannot say which branch they are in. */
  return 'branch' in candidate
}

export function readSession(): Session | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    /* A hand-edited or half-written entry must sign the user out, not crash
     * the app on boot. */
    return isSession(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function writeSession(session: Session): void {
  window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session))
}

export function clearSession(): void {
  window.sessionStorage.removeItem(STORAGE_KEY)
}
