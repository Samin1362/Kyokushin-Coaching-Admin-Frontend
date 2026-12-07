import { BeltChip, KeyValueGrid, type KeyValueItem } from '@/components/display'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatDate } from '@/lib/datetime'
import type { GuardianDetails, ParentProfile, Student } from '@/types/domain'

function guardianItems(guardian: GuardianDetails): KeyValueItem[] {
  return [
    { label: 'Name', value: guardian.name },
    { label: 'Mobile', value: guardian.mobile },
    { label: 'Profession', value: guardian.profession ?? '—' },
    { label: 'Organisation', value: guardian.organization ?? '—' },
    { label: 'Email', value: guardian.email ?? '—' },
    { label: 'Address', value: guardian.address ?? '—', full: true },
  ]
}

/**
 * Read-only student and guardian details.
 *
 * A parent cannot edit these here: a changed address or mobile number has to
 * reach the office, and silently letting the record drift apart from what the
 * school believes would be worse than an extra phone call. Phase 4 gives the
 * office the edit form.
 */
export function ProfileTab({
  student,
  parent,
}: {
  student: Student
  parent: ParentProfile | null
}) {
  const studentItems: KeyValueItem[] = [
    { label: 'Student ID', value: student.code },
    { label: 'Belt', value: <BeltChip belt={student.belt} size="sm" /> },
    { label: 'Date of birth', value: formatDate(student.dateOfBirth) },
    { label: 'School', value: student.schoolName },
    { label: 'Class', value: student.schoolClass },
    { label: 'Started karate', value: formatDate(student.karateStartDate) },
  ]

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Student</CardTitle>
        </CardHeader>
        <CardContent>
          <KeyValueGrid items={studentItems} columns={2} />
        </CardContent>
      </Card>

      {parent?.father ? (
        <Card>
          <CardHeader>
            <CardTitle>Father</CardTitle>
          </CardHeader>
          <CardContent>
            <KeyValueGrid items={guardianItems(parent.father)} columns={2} />
          </CardContent>
        </Card>
      ) : null}

      {parent?.mother ? (
        <Card>
          <CardHeader>
            <CardTitle>Mother</CardTitle>
          </CardHeader>
          <CardContent>
            <KeyValueGrid items={guardianItems(parent.mother)} columns={2} />
          </CardContent>
        </Card>
      ) : null}

      {parent?.emergencyContact ? (
        <Card>
          <CardHeader>
            <CardTitle>Emergency contact</CardTitle>
          </CardHeader>
          <CardContent>
            <KeyValueGrid
              items={[
                { label: 'Name', value: parent.emergencyContact.name },
                { label: 'Relationship', value: parent.emergencyContact.relationship },
                { label: 'Mobile', value: parent.emergencyContact.mobile },
              ]}
              columns={2}
            />
          </CardContent>
        </Card>
      ) : null}

      <p className="text-caption text-foreground-muted">
        To correct any of these details, contact the school office.
      </p>
    </div>
  )
}
