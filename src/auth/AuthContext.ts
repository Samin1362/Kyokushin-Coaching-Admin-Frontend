import { createContext } from 'react'

import type { User } from '@/types/domain'

import { denyAll, type PermissionCheck } from './permissions'

export interface AuthState {
  /** The signed-in user, or null. */
  user: User | null
  /** False until the stored session has been read. Guards must wait for it. */
  ready: boolean
  /** Permission check for the acting user. Denies everything when signed out. */
  can: PermissionCheck
  signIn: (identifier: string, password: string) => Promise<User>
  signOut: () => Promise<void>
}

/*
 * The context lives in its own module: a file exporting both a component and a
 * context breaks Fast Refresh.
 */
export const AuthContext = createContext<AuthState>({
  user: null,
  ready: false,
  can: denyAll,
  signIn: () => Promise.reject(new Error('AuthProvider is missing')),
  signOut: () => Promise.reject(new Error('AuthProvider is missing')),
})
