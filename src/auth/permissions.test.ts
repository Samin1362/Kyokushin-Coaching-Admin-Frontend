import { describe, expect, it } from 'vitest'

import { ROLES } from '@/types/domain'

import {
  isStaffRole,
  PERMISSIONS,
  permissionCheckFor,
  permissionsForRole,
} from './permissions'

describe('permissionsForRole', () => {
  it('grants the super admin every permission', () => {
    const granted = permissionsForRole('SUPER_ADMIN')
    for (const permission of Object.values(PERMISSIONS)) {
      expect(granted).toContain(permission)
    }
  })

  it('withholds settings from the fee officer', () => {
    const can = permissionCheckFor('FEE_OFFICER')
    // They run the money day to day...
    expect(can(PERMISSIONS.paymentsVerify)).toBe(true)
    expect(can(PERMISSIONS.feesManage)).toBe(true)
    expect(can(PERMISSIONS.reportsExport)).toBe(true)
    // ...but not the fee amount or the reminder schedule.
    expect(can(PERMISSIONS.settingsManage)).toBe(false)
  })

  it('gives the instructor no financial access at all, not even read-only', () => {
    const can = permissionCheckFor('INSTRUCTOR')
    expect(can(PERMISSIONS.studentsView)).toBe(true)

    expect(can(PERMISSIONS.feesView)).toBe(false)
    expect(can(PERMISSIONS.paymentsView)).toBe(false)
    expect(can(PERMISSIONS.reportsView)).toBe(false)
    expect(can(PERMISSIONS.studentsEdit)).toBe(false)
  })

  it('gives a parent no admin permission whatsoever', () => {
    const can = permissionCheckFor('PARENT')
    for (const permission of Object.values(PERMISSIONS)) {
      expect(can(permission)).toBe(false)
    }
  })

  it('denies everything when nobody is signed in', () => {
    const can = permissionCheckFor(null)
    expect(can(PERMISSIONS.studentsView)).toBe(false)
    expect(can(PERMISSIONS.dashboardView)).toBe(false)
  })

  it('returns a set for every role in the union', () => {
    for (const role of ROLES) {
      expect(Array.isArray(permissionsForRole(role))).toBe(true)
    }
  })
})

describe('isStaffRole', () => {
  it('separates the two shells', () => {
    expect(isStaffRole('SUPER_ADMIN')).toBe(true)
    expect(isStaffRole('FEE_OFFICER')).toBe(true)
    expect(isStaffRole('INSTRUCTOR')).toBe(true)
    expect(isStaffRole('PARENT')).toBe(false)
  })
})
