import { afterEach, describe, expect, it } from 'vitest'

import type { User } from '@/types/domain'

import { clearSession, readSession, writeSession } from './session'

const user: User = {
  id: 'usr_1',
  branchId: 'br_1',
  name: 'Shihan Karim',
  email: 'branch@kyokushin.test',
  mobile: '+8801700000000',
}

afterEach(() => {
  window.sessionStorage.clear()
})

describe('session storage', () => {
  it('round-trips a session', () => {
    writeSession({ token: 'tok', user, branch: null })
    expect(readSession()).toEqual({ token: 'tok', user, branch: null })
  })

  it('reads null when nothing is stored', () => {
    expect(readSession()).toBeNull()
  })

  it('clears', () => {
    writeSession({ token: 'tok', user, branch: null })
    clearSession()
    expect(readSession()).toBeNull()
  })

  it('treats unparseable storage as signed out rather than throwing', () => {
    /* A half-written or hand-edited entry must sign the user out, not take the
     * whole app down on boot. */
    window.sessionStorage.setItem('kyokushin.session', '{not json')
    expect(readSession()).toBeNull()
  })

  it('rejects a well-formed object that is not a session', () => {
    window.sessionStorage.setItem('kyokushin.session', JSON.stringify({ token: 'tok' }))
    expect(readSession()).toBeNull()

    window.sessionStorage.setItem(
      'kyokushin.session',
      JSON.stringify({ token: 'tok', user: { name: 'no id or role' } }),
    )
    expect(readSession()).toBeNull()
  })

  it('does not use localStorage, so the session dies with the tab', () => {
    writeSession({ token: 'tok', user, branch: null })
    expect(window.localStorage.getItem('kyokushin.session')).toBeNull()
  })
})
