import { createContext } from 'react'

import type { Branch, User } from '@/types/domain'

/** What registering a branch needs. Mirrors `POST /auth/register`. */
export interface RegisterInput {
  readonly branchName: string
  readonly addressLine: string
  readonly contactMobile: string
  readonly adminName: string
  readonly email: string
  readonly password: string
  readonly defaultMonthlyFeePaisa: number
}

export interface AuthState {
  /** The signed-in user, or null. */
  user: User | null
  /**
   * The branch this session acts in, or null when signed out (or for a
   * parent). Everything the user can see belongs to it.
   */
  branch: Branch | null
  /** False until the stored session has been read. Guards must wait for it. */
  ready: boolean
  signIn: (identifier: string, password: string) => Promise<User>
  /**
   * Create a branch and its login, then sign in.
   *
   * One call, because a flow that created the branch and then asked the user
   * to sign in separately could leave a branch nobody can reach.
   */
  signUp: (input: RegisterInput) => Promise<User>
  signOut: () => Promise<void>
}

/*
 * The context lives in its own module: a file exporting both a component and a
 * context breaks Fast Refresh.
 */
export const AuthContext = createContext<AuthState>({
  user: null,
  branch: null,
  ready: false,
  signIn: () => Promise.reject(new Error('AuthProvider is missing')),
  signUp: () => Promise.reject(new Error('AuthProvider is missing')),
  signOut: () => Promise.reject(new Error('AuthProvider is missing')),
})
