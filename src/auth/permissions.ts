import type { Role } from '@/types/domain'

/**
 * Action-based permission keys, denied by default.
 *
 * These exist so navigation and controls can be filtered for CLARITY. They are
 * NOT a security boundary — the backend re-authorises every request from
 * Phase 7, and a hidden button is not an access control.
 */
export const PERMISSIONS = {
  dashboardView: 'dashboard.view',

  studentsView: 'students.view',
  studentsCreate: 'students.create',
  studentsEdit: 'students.edit',

  feesView: 'fees.view',
  /** Generate a month, waive or adjust a fee. */
  feesManage: 'fees.manage',

  paymentsView: 'payments.view',
  /** Verify or reject a submitted payment. This is what moves money in the ledger. */
  paymentsVerify: 'payments.verify',
  /** Record an offline or cash payment directly. */
  paymentsRecord: 'payments.record',

  reportsView: 'reports.view',
  reportsExport: 'reports.export',

  settingsManage: 'settings.manage',
} as const

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS]

export type PermissionCheck = (permission: Permission) => boolean

export const allowAll: PermissionCheck = () => true
export const denyAll: PermissionCheck = () => false

const ALL: readonly Permission[] = Object.values(PERMISSIONS)

/**
 * The Fee Officer runs the money day to day.
 *
 * Everything except settings — the monthly fee amount, the reminder schedule
 * and the school's own details change how every future bill is produced, so
 * they stay with the Super Admin.
 */
const FEE_OFFICER: readonly Permission[] = [
  PERMISSIONS.dashboardView,
  PERMISSIONS.studentsView,
  PERMISSIONS.studentsCreate,
  PERMISSIONS.studentsEdit,
  PERMISSIONS.feesView,
  PERMISSIONS.feesManage,
  PERMISSIONS.paymentsView,
  PERMISSIONS.paymentsVerify,
  PERMISSIONS.paymentsRecord,
  PERMISSIONS.reportsView,
  PERMISSIONS.reportsExport,
]

/**
 * The instructor teaches. They can look up a student and nothing financial —
 * not even read-only. Knowing which families are behind on fees is not part of
 * running a class, and in a small school that information travels.
 */
const INSTRUCTOR: readonly Permission[] = [PERMISSIONS.studentsView]

/**
 * A parent holds no admin permission at all.
 *
 * Their access is to their OWN children, enforced by route and by the server —
 * not by a permission key. Giving them `students.view` would be exactly the
 * mistake that lets one parent read another's child.
 */
const PARENT: readonly Permission[] = []

const BY_ROLE: Readonly<Record<Role, readonly Permission[]>> = {
  SUPER_ADMIN: ALL,
  FEE_OFFICER,
  INSTRUCTOR,
  PARENT,
}

export function permissionsForRole(role: Role): readonly Permission[] {
  return BY_ROLE[role] ?? []
}

export function permissionCheckFor(role: Role | null | undefined): PermissionCheck {
  if (!role) return denyAll
  const granted = new Set<string>(permissionsForRole(role))
  return (permission) => granted.has(permission)
}

/** Staff use the admin console; parents use the portal. Nobody uses both. */
export function isStaffRole(role: Role): boolean {
  return role !== 'PARENT'
}
