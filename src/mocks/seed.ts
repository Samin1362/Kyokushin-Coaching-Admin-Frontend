import type {
  Branch,
  Charge,
  ChargeType,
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

/* -------------------------------------------------------------------------
 * Branches
 *
 * Three independent schools that happen to share a deployment. Each has its
 * own login, its own students, its own money and its own receipt header —
 * and none of them can see another (plan.md §10B.3).
 *
 * The `code` is what keeps them apart on paper. Student codes and receipt
 * numbers are numbered PER BRANCH and carry the branch's prefix, so two
 * branches can never issue the same receipt number.
 * ---------------------------------------------------------------------- */

const ORGANISATION = 'International Karate Organization (I.K.O)'

export const branches: readonly Branch[] = [
  {
    id: 'br_mohakhali',
    name: 'Mohakhali Branch',
    organisationName: ORGANISATION,
    addressLine: 'House 42, Road 7, Mohakhali, Dhaka 1212',
    contactMobile: '+8801711000001',
    /*
     * KKS, not MHK, and deliberately so.
     *
     * Mohakhali is the original school: its students already carry KKS-0001
     * upward on paper, in their record books and on receipts families have
     * kept. Renumbering a child's identifier to tidy a prefix is exactly
     * what a school would refuse, so the oldest branch keeps the oldest
     * prefix and only the newer branches get their own.
     */
    code: 'KKS',
    defaultMonthlyFeePaisa: 1000 * TAKA,
    dueDay: 10,
    createdAt: '2024-01-15T00:00:00.000Z',
  },
  {
    id: 'br_gulshan',
    name: 'Gulshan Branch',
    organisationName: ORGANISATION,
    addressLine: 'Road 11, Gulshan 1, Dhaka 1212',
    contactMobile: '+8801711000002',
    code: 'GLS',
    /* A different fee from Mohakhali, deliberately: a branch that cannot set
     * its own price is not independent, and a seed where all three agree
     * would never catch a scope leak. */
    defaultMonthlyFeePaisa: 1500 * TAKA,
    dueDay: 10,
    createdAt: '2024-06-01T00:00:00.000Z',
  },
  {
    id: 'br_kafrul',
    name: 'Kafrul Branch',
    organisationName: ORGANISATION,
    addressLine: 'Section 6, Kafrul, Dhaka 1206',
    contactMobile: '+8801711000003',
    code: 'KFL',
    defaultMonthlyFeePaisa: 800 * TAKA,
    dueDay: 15,
    createdAt: '2025-03-10T00:00:00.000Z',
  },
]

/** @deprecated Superseded by `branches`. Kept until the screens move over. */
export const settings: SchoolSettings = {
  schoolName: 'Kyokushin Karate School',
  organisationName: ORGANISATION,
  addressLine: 'House 42, Road 7, Dhanmondi, Dhaka 1205',
  contactMobile: '+8801711000000',
  defaultMonthlyFeePaisa: 1000 * TAKA,
  dueDay: 10,
}

/* -------------------------------------------------------------------------
 * Users — one login per branch, which is the whole account list.
 *
 * There were six more: a fee officer, an instructor and three parents. They
 * went with the roles (plan.md §10B.5). Leaving them would have been worse
 * than deleting them: with no permission system left they could all sign in
 * and see everything, which reads as a security hole rather than a removed
 * feature.
 * ---------------------------------------------------------------------- */

export const users: readonly User[] = [
  {
    id: 'usr_mohakhali',
    branchId: 'br_mohakhali',
    name: 'Shihan Karim',
    email: 'mohakhali@kyokushin.test',
    mobile: '+8801711000001',
  },
  {
    id: 'usr_gulshan',
    branchId: 'br_gulshan',
    name: 'Sensei Nasrin',
    email: 'gulshan@kyokushin.test',
    mobile: '+8801711000002',
  },
  {
    id: 'usr_kafrul',
    branchId: 'br_kafrul',
    name: 'Sensei Jahid',
    email: 'kafrul@kyokushin.test',
    mobile: '+8801711000003',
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

/**
 * Mohakhali carries the detailed fixture — the arrears, the half-month, the
 * student on leave — because that is what the ledger tests assert against,
 * and it keeps the KKS codes its real students already have.
 *
 * Gulshan and Kafrul exist for a different reason: a scope leak has to have
 * somewhere to leak FROM. A test that signs into Gulshan and asks for a
 * Mohakhali student proves nothing if Gulshan is empty.
 *
 * Note the codes. Gulshan's first student is GLS-0001, not KKS-0007 — each
 * branch numbers its own, or two children end up sharing an identifier.
 */
export const students: readonly StudentSeed[] = [
  {
    id: 'stu_1',
    branchId: 'br_mohakhali',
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
    branchId: 'br_mohakhali',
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
    branchId: 'br_mohakhali',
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
    branchId: 'br_mohakhali',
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
    branchId: 'br_mohakhali',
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
    branchId: 'br_mohakhali',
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
  {
    id: 'stu_7',
    branchId: 'br_gulshan',
    code: 'GLS-0001',
    name: 'Ayesha Siddiqua',
    photoUrl: null,
    dateOfBirth: '2014-02-11',
    gender: 'FEMALE',
    schoolName: 'Gulshan Model School',
    schoolClass: 'Class 5',
    admissionDate: '2026-02-01',
    karateStartDate: '2026-02-05',
    belt: 'WHITE',
    status: 'ACTIVE',
    monthlyFeePaisa: 1500 * TAKA,
    parentUserId: 'usr_parent4',
    unpaidMonths: [12],
    partialMonths: [],
  },
  {
    id: 'stu_8',
    branchId: 'br_gulshan',
    code: 'GLS-0002',
    name: 'Zayan Karim',
    photoUrl: null,
    dateOfBirth: '2012-07-23',
    gender: 'MALE',
    schoolName: 'Gulshan Model School',
    schoolClass: 'Class 7',
    admissionDate: '2025-09-01',
    karateStartDate: '2025-09-10',
    belt: 'YELLOW',
    status: 'ACTIVE',
    monthlyFeePaisa: 1500 * TAKA,
    parentUserId: 'usr_parent5',
    unpaidMonths: [],
    partialMonths: [],
  },
  {
    id: 'stu_9',
    branchId: 'br_kafrul',
    code: 'KFL-0001',
    name: 'Tahmid Hasan',
    photoUrl: null,
    dateOfBirth: '2015-11-02',
    gender: 'MALE',
    schoolName: 'Kafrul High School',
    schoolClass: 'Class 4',
    admissionDate: '2026-05-01',
    karateStartDate: '2026-05-06',
    belt: 'WHITE',
    status: 'ACTIVE',
    monthlyFeePaisa: 800 * TAKA,
    parentUserId: 'usr_parent6',
    unpaidMonths: [11, 12],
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
  {
    id: 'par_4',
    userId: 'usr_parent4',
    father: {
      name: 'Shafiq Siddique',
      profession: 'Architect',
      organization: 'Vertex Design',
      mobile: '+8801711000041',
      email: 'shafiq@example.test',
      address: 'Road 11, Gulshan 1, Dhaka',
    },
    mother: null,
    emergencyContact: {
      name: 'Rumi Siddique',
      relationship: 'Aunt',
      mobile: '+8801711000051',
    },
    studentIds: ['stu_7'],
  },
  {
    id: 'par_5',
    userId: 'usr_parent5',
    father: {
      name: 'Tanvir Karim',
      profession: 'Doctor',
      organization: 'Square Hospital',
      mobile: '+8801711000042',
      email: 'tanvir@example.test',
      address: 'Road 27, Gulshan 2, Dhaka',
    },
    mother: null,
    emergencyContact: {
      name: 'Shirin Karim',
      relationship: 'Mother',
      mobile: '+8801711000052',
    },
    studentIds: ['stu_8'],
  },
  {
    /*
     * No email anywhere on this family, deliberately.
     *
     * The receipt is emailed when a payment is recorded (plan.md §10B.8), and
     * "there is no address on file" has to be a VISIBLE outcome rather than a
     * silent no-op. Without a fixture that cannot be emailed, that path is
     * never exercised and the first time anyone meets it is at the desk.
     */
    id: 'par_6',
    userId: 'usr_parent6',
    father: {
      name: 'Mizanur Hasan',
      profession: 'Shopkeeper',
      organization: 'Hasan Stores',
      mobile: '+8801711000043',
      email: null,
      address: 'Section 6, Kafrul, Dhaka',
    },
    mother: null,
    emergencyContact: {
      name: 'Salma Hasan',
      relationship: 'Mother',
      mobile: '+8801711000053',
    },
    studentIds: ['stu_9'],
  },
]

/* -------------------------------------------------------------------------
 * Charges
 *
 * Twelve months of 2026 per active student, plus the one-off charges the
 * school's paper receipt actually lists — admission, registration, a belt
 * test, a gi and a camp. Seeded settled or unsettled so every screen has a
 * real example of a charge that is not a month.
 * ---------------------------------------------------------------------- */

function monthlyCharges(): Charge[] {
  const charges: Charge[] = []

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
      const dueDate = `${SEED_YEAR}-${String(month).padStart(2, '0')}-${String(
        settings.dueDay,
      ).padStart(2, '0')}`

      charges.push({
        id: `fee_${student.id}_${SEED_YEAR}_${month}`,
        studentId: student.id,
        type: 'MONTHLY',
        label: null,
        year: SEED_YEAR,
        month,
        feePaisa: fee,
        paidPaisa: paid,
        duePaisa: due,
        status,
        dueDate,
        raisedAt: `${SEED_YEAR}-${String(month).padStart(2, '0')}-01T00:00:00.000Z`,
      })
    }
  }

  return charges
}

/**
 * The one-off charges — `[studentId, type, label, taka, month it fell due]`.
 *
 * ALL SETTLED, every one, and that is deliberate rather than lazy.
 *
 * What a student owes is the seed's contract with the tests: one child is
 * three months behind, one owes a half month, one owes nothing at all, and
 * a dozen assertions name those figures. Seeding an UNPAID admission fee
 * would silently move all of them, and a suite that has to be re-baselined
 * to accept new seed data stops being able to catch a real regression in
 * the arithmetic.
 *
 * So these exist to prove the other half: that a charge which is not a month
 * shows up correctly in a ledger, on a receipt, and in the collection
 * report. An unpaid one is raised through `POST /charges` by the tests that
 * are about unpaid one-off charges, which exercises the endpoint too.
 */
const ONE_OFFS: readonly [string, ChargeType, string | null, number, number][] = [
  ['stu_1', 'ADMISSION', null, 2000, 1],
  ['stu_1', 'BELT_TEST', null, 800, 6],
  ['stu_2', 'ADMISSION', null, 2000, 3],
  ['stu_2', 'DRESS', null, 1500, 3],
  ['stu_3', 'REGISTRATION', null, 1200, 1],
  ['stu_3', 'CAMP', null, 2500, 7],
  ['stu_4', 'ADMISSION', null, 2000, 2],
  ['stu_4', 'BELT', null, 600, 9],
  ['stu_4', 'OTHER', 'Seminar', 1000, 9],
]

function oneOffCharges(): Charge[] {
  return ONE_OFFS.map(([studentId, type, label, taka, month], index) => {
    const fee = taka * TAKA
    const paid = fee
    return {
      id: `chg_${index + 1}`,
      studentId,
      type,
      label,
      /* No year or month: these are not billed by month, which is the whole
       * reason `Charge` generalised away from a fee period. */
      year: null,
      month: null,
      feePaisa: fee,
      paidPaisa: paid,
      duePaisa: fee - paid,
      status: 'PAID',
      dueDate: `${SEED_YEAR}-${String(month).padStart(2, '0')}-${String(
        settings.dueDay,
      ).padStart(2, '0')}`,
      raisedAt: `${SEED_YEAR}-${String(month).padStart(2, '0')}-02T09:00:00.000Z`,
    }
  })
}

export const charges: readonly Charge[] = [...monthlyCharges(), ...oneOffCharges()]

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

  // One verified payment per settled (or part-settled) charge, of any type.
  for (const charge of charges) {
    if (charge.paidPaisa === 0) continue
    sequence += 1
    const student = students.find((s) => s.id === charge.studentId)
    if (!student) continue

    const method = METHOD_CYCLE[sequence % METHOD_CYCLE.length] ?? 'BKASH'
    /* A monthly charge was paid in its own month; a one-off on the day after
     * it was raised. */
    const paidAt =
      charge.year !== null && charge.month !== null
        ? `${charge.year}-${String(charge.month).padStart(2, '0')}-07T09:15:00.000Z`
        : charge.raisedAt

    list.push({
      id: `pay_${sequence}`,
      studentId: student.id,
      studentName: student.name,
      studentCode: student.code,
      amountPaisa: charge.paidPaisa,
      method,
      transactionId: method === 'CASH' ? null : `TRX${100000 + sequence}`,
      slipUrl: null,
      paidAt,
      submittedAt: paidAt,
      status: 'VERIFIED',
      rejectionReason: null,
      verifiedAt: paidAt,
      /* The fee officer took every historical payment. */
      receivedBy: 'Rumana Akter',
      receiptId: `rcp_${sequence}`,
      allocations: [
        {
          chargeId: charge.id,
          type: charge.type,
          label: charge.label,
          year: charge.year,
          month: charge.month,
          amountPaisa: charge.paidPaisa,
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
    /* Unverified: nobody at the school has accepted this money yet, and
     * writing a name here would say they had. */
    receivedBy: null,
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
    /* Unverified: nobody at the school has accepted this money yet, and
     * writing a name here would say they had. */
    receivedBy: null,
    receiptId: null,
    allocations: [],
  })

  return list
}

export const payments: readonly Payment[] = buildPayments()

/**
 * Receipt numbers are counted PER BRANCH, with the branch's own prefix.
 *
 * Numbering them across the whole database — which is what `index + 1` did —
 * gives two branches issuing on the same day the same number on two pieces
 * of paper. That is an accounting problem, not a cosmetic one, and it is
 * invisible until someone reconciles two books against each other
 * (plan.md §10B.4).
 */
export const receipts: readonly Receipt[] = (() => {
  const perBranch = new Map<string, number>()
  return payments
    .filter((payment) => payment.receiptId !== null)
    .map((payment) => {
      const student = students.find((row) => row.id === payment.studentId)
      const branch =
        branches.find((row) => row.id === student?.branchId) ?? branches[0]!
      const next = (perBranch.get(branch.id) ?? 0) + 1
      perBranch.set(branch.id, next)

      return {
        id: payment.receiptId as string,
        number: `${branch.code}-RCP-${SEED_YEAR}-${String(next).padStart(4, '0')}`,
        paymentId: payment.id,
        studentId: payment.studentId,
        issuedAt: payment.verifiedAt ?? payment.submittedAt,
      }
    })
})()

/* -------------------------------------------------------------------------
 * Lookups
 * ---------------------------------------------------------------------- */

export function studentsForParent(userId: string): readonly Student[] {
  return students.filter((student) => student.parentUserId === userId)
}

export function outstandingFor(studentId: string): number {
  return charges
    .filter((charge) => charge.studentId === studentId)
    .reduce((total, charge) => total + charge.duePaisa, 0)
}

export function hasPendingPayment(studentId: string): boolean {
  return payments.some(
    (payment) => payment.studentId === studentId && payment.status === 'SUBMITTED',
  )
}
