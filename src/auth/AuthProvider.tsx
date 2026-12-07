import { useCallback, useMemo, useState, type ReactNode } from 'react'

import { api } from '@/api/client'
import type { Branch, User } from '@/types/domain'

import { AuthContext, type AuthState, type RegisterInput } from './AuthContext'
import { clearSession, readSession, writeSession, type Session } from './session'

interface SignInResponse {
  readonly token: string
  readonly user: User
  readonly branch: Branch | null
}

/**
 * Holds the signed-in user for the whole application.
 *
 * The stored session is read SYNCHRONOUSLY during the first render rather than
 * in an effect. Reading it in an effect means the first paint is always
 * "signed out", so a reload on any protected page flashes the login screen
 * before restoring — on every page load, for every user.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => readSession())

  /*
   * `ready` is true from the start because the session is read synchronously.
   * It stays in the contract because Phase 7 adds a token refresh on boot,
   * which genuinely is asynchronous — and every guard already waits for it.
   */
  const signIn = useCallback(async (identifier: string, password: string) => {
    const result = await api.post<SignInResponse>('/auth/login', {
      identifier,
      password,
    })
    const next: Session = {
      token: result.token,
      user: result.user,
      branch: result.branch,
    }
    writeSession(next)
    setSession(next)
    return result.user
  }, [])

  const signUp = useCallback(async (input: RegisterInput) => {
    const result = await api.post<SignInResponse>('/auth/register', input)
    const next: Session = {
      token: result.token,
      user: result.user,
      branch: result.branch,
    }
    writeSession(next)
    setSession(next)
    return result.user
  }, [])

  const signOut = useCallback(async () => {
    try {
      await api.post('/auth/logout')
    } catch {
      /* A failed logout call must still sign the user out locally. Leaving
       * them signed in because the network blipped is the worse outcome. */
    }
    clearSession()
    setSession(null)
  }, [])

  const value = useMemo<AuthState>(
    () => ({
      user: session?.user ?? null,
      branch: session?.branch ?? null,
      ready: true,
      signIn,
      signUp,
      signOut,
    }),
    [session, signIn, signUp, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
