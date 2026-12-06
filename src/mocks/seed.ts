import type {
  FeePeriod,
  FeeStatus,
  ParentProfile,
  Payment,
  PaymentMethod,
  Receipt,
  SchoolSettings,
  Student,
  User,
} from '@/types/domain'

/**
 * The mock school.
 *
 * Deliberately NOT random. A fixture that shuffles on every reload cannot be
 * screenshotted, cannot be asserted against, and hides the one row that breaks
 * the layout. Everything here is fixed, and it is shaped like a real term:
 * students who pay on time, one who pays half, one three months behind, one on
 * leave and one who left.
 *
 * The seed year is 2026 and "today" is treated as December 2026.
 */

export const SEED_YEAR = 2026
export const SEED_MONTH = 12

const TAKA = 100 // paisa per taka

export const settings: SchoolSettings = {
  schoolName: 'Kyokushin Karate School',
  addressLine: 'House 42, Road 7, Dhanmondi, Dhaka 1205',
  contactMobile: '+8801711000000',
  defaultMonthlyFeePaisa: 1000 * TAKA,
  reminderDay: 5,
  dueDay: 10,
  remindersEnabled: true,
}

/* -------------------------------------------------------------------------
 * Users — one per role, so every permission path can be signed into.
 * ---------------------------------------------------------------------- */

export const users: readonly User[] = [
  {
    id: 'usr_admin',
    name: 'Shihan Karim',
    email: 'admin@kyokushin.test',
    mobile: '+8801711000001',
    role: 'SUPER_ADMIN',
  },
  {
    id: 'usr_fee',
    name: 'Rumana Akter',
    email: 'fees@kyokushin.test',
    mobile: '+8801711000002',
    role: 'FEE_OFFICER',
  },
  {
    id: 'usr_sensei',
    name: 'Sensei Jahid',
    email: 'instructor@kyokushin.test',
    mobile: '+8801711000003',
    role: 'INSTRUCTOR',
  },
  {
    id: 'usr_parent1',
    name: 'Md Rahman',
    email: 'rahman@example.test',
    mobile: '+8801711000011',
    role: 'PARENT',
  },
  {
    id: 'usr_parent2',
    name: 'Sharmin Chowdhury',
    email: 'sharmin@example.test',
    mobile: '+8801711000012',
    role: 'PARENT',
  },
  {
    id: 'usr_parent3',
    name: 'Abdul Haque',
    email: null,
    mobile: '+8801711000013',
    role: 'PARENT',
  },
]

/* -------------------------------------------------------------------------
 * Students
 * ---------------------------------------------------------------------- */

interface StudentSeed extends Student {
  readonly parentUserId: string
  /** Which months, counting back from December 2026, were left unpaid. */
  readonly unpaidMonths: readonly number[]
  readonly partialMonths: readonly number[]
}

export const students: readonly StudentSeed[] = [
  {
    id: 'stu_1',
    code: 'KKS-0001',
    name: 'Tanvir Rahman',
    photoUrl: null,
    dateOfBirth: '2014-03-11',
    gender: 'MALE',
    schoolName: 'Dhanmondi Govt. Boys High School',
    schoolClass: 'Class 6',
    admissionDate: '2025-01-12',
    karateStartDate: '2025-01-20',
    belt: 'ORANGE',
    status: 'ACTIVE',
    monthlyFeePaisa: 1000 * TAKA,
    parentUserId: 'usr_parent1',
    unpaidMonths: [12],
    partialMonths: [],
  },
  {
    id: 'stu_2',
    // A Bangla name in the fixture, so the font stack is exercised from the
    // first screen rather than discovered late.
    code: 'KKS-0002',
    name: 'সাদিয়া ইসলাম',
    photoUrl: null,
    dateOfBirth: '2016-07-02',
    gender: 'FEMALE',
    schoolName: 'Viqarunnisa Noon School',
    schoolClass: 'Class 4',
    admissionDate: '2025-06-01',
    karateStartDate: '2025-06-08',
    belt: 'WHITE',
    status: 'ACTIVE',
    monthlyFeePaisa: 1000 * TAKA,
    parentUserId: 'usr_parent1',
    unpaidMonths: [],
    partialMonths: [12],
  },
  {
    id: 'stu_3',
    code: 'KKS-0003',
    name: 'Mahmudul Hasan Chowdhury',
    photoUrl: null,
    dateOfBirth: '2012-11-23',
    gender: 'MALE',
    schoolName: 'Dhaka Residential Model College',
    schoolClass: 'Class 8',
    admissionDate: '2024-02-15',
    karateStartDate: '2024-02-20',
    belt: 'GREEN',
    status: 'ACTIVE',
    monthlyFeePaisa: 1200 * TAKA,
    parentUserId: 'usr_parent2',
    /* Three months behind — the case the due report exists for. */
    unpaidMonths: [10, 11, 12],
    partialMonths: [],
  },
  {
    id: 'stu_4',
    code: 'KKS-0004',
    name: 'Nusrat Jahan',
    photoUrl: null,
    dateOfBirth: '2015-01-30',
    gender: 'FEMALE',
    schoolName: 'Viqarunnisa Noon School',
    schoolClass: 'Class 5',
    admissionDate: '2025-03-10',
    karateStartDate: '2025-03-15',
    belt: 'BROWN',
    status: 'ACTIVE',
    monthlyFeePaisa: 1200 * TAKA,
    parentUserId: 'usr_parent2',
    unpaidMonths: [],
    partialMonths: [],
  },
  {
    id: 'stu_5',
    code: 'KKS-0005',
    name: 'Arif Haque',
    photoUrl: null,
    dateOfBirth: '2013-09-05',
    gender: 'MALE',
    schoolName: 'Ideal School and College',
    schoolClass: 'Class 7',
    admissionDate: '2024-08-01',
    karateStartDate: '2024-08-05',
    belt: 'BLUE',
    /* On leave — no fee is generated while a student is away. */
    status: 'LEAVE',
    monthlyFeePaisa: 1000 * TAKA,
    parentUserId: 'usr_parent3',
    unpaidMonths: [],
    partialMonths: [],
  },
  {
    id: 'stu_6',
    code: 'KKS-0006',
    name: 'Rafi Haque',
    photoUrl: null,
    dateOfBirth: '2011-04-18',
    gender: 'MALE',
    schoolName: 'Ideal School and College',
    schoolClass: 'Class 9',
    admissionDate: '2023-05-20',
    karateStartDate: '2023-05-25',
    belt: 'BLACK',
    status: 'LEFT',
    monthlyFeePaisa: 1000 * TAKA,
    parentUserId: 'usr_parent3',
    unpaidMonths: [],
    partialMonths: [],
  },
]

export const parents: readonly ParentProfile[] = [
  {
    id: 'par_1',
    userId: 'usr_parent1',
    father: {
      name: 'Md Rahman',
      profession: 'Banker',
      organization: 'Sonali Bank',
      mobile: '+8801711000011',
      email: 'rahman@example.test',
      address: 'House 12, Road 5, Dhanmondi, Dhaka',
    },
    mother: {
      name: 'Nasrin Rahman',
      profession: 'Teacher',
      organization: 'Dhanmondi Girls School',
      mobile: '+8801711000021',
      email: null,
      address: 'House 12, Road 5, Dhanmondi, Dhaka',
    },
    emergencyContact: {
      name: 'Kamrul Islam',
      relationship: 'Uncle',
      mobile: '+8801711000031',
    },
    studentIds: ['stu_1', 'stu_2'],
  },
  {
    id: 'par_2',
    userId: 'usr_parent2',
    father: {
      name: 'Imran Chowdhury',
      profession: 'Engineer',
      organization: 'Grameenphone',
      mobile: '+8801711000022',
      email: null,
      address: 'Flat 4B, Gulshan 2, Dhaka',
    },
    mother: {
      name: 'Sharmin Chowdhury',
      profession: 'Doctor',
      organization: 'Square Hospital',
      mobile: '+8801711000012',
      email: 'sharmin@example.test',
      address: 'Flat 4B, Gulshan 2, Dhaka',
    },
    emergencyContact: null,
    studentIds: ['stu_3', 'stu_4'],
  },
  {
    id: 'par_3',
    userId: 'usr_parent3',
    father: {
      name: 'Abdul Haque',
      profession: 'Businessman',
      organization: null,
      mobile: '+8801711000013',
      email: null,
      address: 'Mirpur 10, Dhaka',
    },
    mother: null,
    emergencyContact: null,
    studentIds: ['stu_5', 'stu_6'],
  },
]

/* -------------------------------------------------------------------------
 * Fee periods — twelve months of 2026 per active student.
 * ---------------------------------------------------------------------- */

function buildFeePeriods(): FeePeriod[] {
  const periods: FeePeriod[] = []

  for (const student of students) {
    /* A student on leave or who has left is not billed — the generator skips
     * them, so their ledger simply stops. */
    if (student.status !== 'ACTIVE') continue

    const admissionMonth =
      new Date(student.admissionDate).getFullYear() < SEED_YEAR
        ? 1
        : new Date(student.admissionDate).getMonth() + 1

    for (let month = admissionMonth; month <= SEED_MONTH; month++) {
      const fee = student.monthlyFeePaisa
      const isUnpaid = student.unpaidMonths.includes(month)
      const isPartial = student.partialMonths.includes(month)

      const paid = isUnpaid ? 0 : isPartial ? Math.floor(fee / 2) : fee
      const due = fee - paid
      const status: FeeStatus = due === 0 ? 'PAID' : paid > 0 ? 'PARTIAL' : 'DUE'

      periods.push({
        id: `fee_${student.id}_${SEED_YEAR}_${month}`,
        studentId: student.id,
        year: SEED_YEAR,
        month,
        feePaisa: fee,
        paidPaisa: paid,
        duePaisa: due,
        status,
        dueDate: `${SEED_YEAR}-${String(month).padStart(2, '0')}-${String(
          settings.dueDay,
        ).padStart(2, '0')}`,
      })
    }
  }

  return periods
}

export const feePeriods: readonly FeePeriod[] = buildFeePeriods()

/* -------------------------------------------------------------------------
 * Payments
 * ---------------------------------------------------------------------- */

const METHOD_CYCLE: readonly PaymentMethod[] = [
  'BKASH',
  'NAGAD',
  'BANK',
  'CASH',
  'CARD',
]

function buildPayments(): Payment[] {
  const list: Payment[] = []
  let sequence = 0

  // One verified payment per settled (or part-settled) fee period.
  for (const period of feePeriods) {
    if (period.paidPaisa === 0) continue
    sequence += 1
    const student = students.find((s) => s.id === period.studentId)
    if (!student) continue

    const method = METHOD_CYCLE[sequence % METHOD_CYCLE.length] ?? 'BKASH'
    const paidAt = `${period.year}-${String(period.month).padStart(2, '0')}-07T09:15:00.000Z`

    list.push({
      id: `pay_${sequence}`,
      studentId: student.id,
      studentName: student.name,
      studentCode: student.code,
      amountPaisa: period.paidPaisa,
      method,
      transactionId: method === 'CASH' ? null : `TRX${100000 + sequence}`,
      slipUrl: null,
      paidAt,
      submittedAt: paidAt,
      status: 'VERIFIED',
      rejectionReason: null,
      verifiedAt: paidAt,
      receiptId: `rcp_${sequence}`,
      allocations: [
        {
          feePeriodId: period.id,
          year: period.year,
          month: period.month,
          amountPaisa: period.paidPaisa,
        },
      ],
    })
  }

  /*
   * Two claims awaiting verification — both on the FIRST parent's children.
   *
   * These are the reason the payments queue exists, and the reason the parent
   * portal must never show "submitted" as settled: the money may be real, but
   * the ledger has not accepted it yet.
   *
   * Deliberately NOT on Mahmudul. He is the student who is three months
   * behind, which makes him the only one who exercises oldest-first
   * allocation — and a student with a claim pending cannot submit another, so
   * putting one on him made that whole path unreachable from the UI. The two
   * parents now demonstrate different halves: the first sees claims awaiting
   * verification, the second can actually pay off arrears.
   */
  list.push({
    id: 'pay_pending_1',
    studentId: 'stu_2',
    studentName: 'সাদিয়া ইসলাম',
    studentCode: 'KKS-0002',
    amountPaisa: 500 * TAKA,
    method: 'BKASH',
    transactionId: '8N7A2KD91',
    slipUrl: null,
    paidAt: '2026-12-03T06:40:00.000Z',
    submittedAt: '2026-12-03T06:42:00.000Z',
    status: 'SUBMITTED',
    rejectionReason: null,
    verifiedAt: null,
    receiptId: null,
    allocations: [],
  })

  list.push({
    id: 'pay_pending_2',
    studentId: 'stu_1',
    studentName: 'Tanvir Rahman',
    studentCode: 'KKS-0001',
    amountPaisa: 1000 * TAKA,
    method: 'BANK',
    transactionId: 'DBBL-77421',
    slipUrl: null,
    paidAt: '2026-12-04T11:05:00.000Z',
    submittedAt: '2026-12-04T11:20:00.000Z',
    status: 'SUBMITTED',
    rejectionReason: null,
    verifiedAt: null,
    receiptId: null,
    allocations: [],
  })

  return list
}

export const payments: readonly Payment[] = buildPayments()

export const receipts: readonly Receipt[] = payments
  .filter((payment) => payment.receiptId !== null)
  .map((payment, index) => ({
    id: payment.receiptId as string,
    number: `KKS-RCP-${SEED_YEAR}-${String(index + 1).padStart(4, '0')}`,
    paymentId: payment.id,
    studentId: payment.studentId,
    issuedAt: payment.verifiedAt ?? payment.submittedAt,
  }))

/* -------------------------------------------------------------------------
 * Lookups
 * ---------------------------------------------------------------------- */

export function studentsForParent(userId: string): readonly Student[] {
  return students.filter((student) => student.parentUserId === userId)
}

export function outstandingFor(studentId: string): number {
  return feePeriods
    .filter((period) => period.studentId === studentId)
    .reduce((total, period) => total + period.duePaisa, 0)
}

export function hasPendingPayment(studentId: string): boolean {
  return payments.some(
    (payment) => payment.studentId === studentId && payment.status === 'SUBMITTED',
  )
}
