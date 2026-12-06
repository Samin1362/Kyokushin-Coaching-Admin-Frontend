import { UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { ROUTES } from '@/app/routes'
import { useAuth } from '@/auth/useAuth'
import { PERMISSIONS } from '@/auth/permissions'
import {
  DataTable,
  FilterBar,
  Pagination,
  RecordCardList,
  type AdminColumn,
  type AppliedFilter,
  type SortState,
} from '@/components/data'
import { BeltChip, MoneyAmount, PageHeader, StatusBadge } from '@/components/display'
import { EmptyState, ErrorState, LoadingState } from '@/components/feedback'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useIsTableViewport } from '@/lib/hooks/useBreakpoint'
import { statusLabel } from '@/lib/status'
import type { Student, StudentStatus } from '@/types/domain'

import { useStudents } from './queries'

/**
 * One column definition drives BOTH renderers — the table at `lg` and up, the
 * record cards below it. plan.md §1C: writing a list means writing one column
 * config, not two UIs.
 */
const columns: readonly AdminColumn<Student>[] = [
  {
    id: 'code',
    header: 'ID',
    cell: (row) => <span className="font-mono text-caption">{row.code}</span>,
    sortable: true,
    sticky: true,
    width: '8rem',
    card: 'hidden',
  },
  {
    id: 'name',
    header: 'Name',
    cell: (row) => (
      <div className="min-w-0">
        <span className="block truncate text-body-strong">{row.name}</span>
        <span className="block truncate text-caption text-foreground-muted lg:hidden">
          {row.code}
        </span>
      </div>
    ),
    sortable: true,
    card: 'title',
  },
  {
    id: 'schoolClass',
    header: 'Class',
    cell: (row) => row.schoolClass || '—',
    card: 'meta',
  },
  {
    id: 'belt',
    header: 'Belt',
    cell: (row) => <BeltChip belt={row.belt} />,
    card: 'meta',
  },
  {
    id: 'monthlyFeePaisa',
    header: 'Monthly fee',
    cell: (row) => <MoneyAmount paisa={row.monthlyFeePaisa} />,
    align: 'right',
    sortable: true,
    card: 'meta',
  },
  {
    id: 'status',
    header: 'Status',
    cell: (row) => <StatusBadge domain="studentStatus" value={row.status} />,
    card: 'status',
  },
]

const STATUSES: readonly StudentStatus[] = ['ACTIVE', 'LEAVE', 'LEFT']

export function StudentsPage() {
  const { can } = useAuth()
  const navigate = useNavigate()
  const isTableViewport = useIsTableViewport()

  /*
   * Sort, filter and paging are treated as SERVER-DRIVEN from day one, even
   * against mocks. Sorting an array in the browser works until the first page
   * of 25 is not the whole school, and by then the table is rewritten.
   */
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<StudentStatus | ''>('')
  const [sort, setSort] = useState<SortState>({ field: 'code', direction: 'asc' })
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)

  const query = useStudents({
    search,
    status,
    sort: sort.field,
    direction: sort.direction,
    page,
    pageSize,
  })

  const applied: AppliedFilter[] = status
    ? [{ id: 'status', label: 'Status', value: statusLabel('studentStatus', status) }]
    : []

  const rows = query.data?.rows ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        title="Students"
        description="Everyone enrolled, on leave, or left."
        actions={
          can(PERMISSIONS.studentsCreate) ? (
            <Button asChild>
              <Link to={ROUTES.studentNew}>
                <UserPlus /> New student
              </Link>
            </Button>
          ) : null
        }
      />

      <FilterBar
        applied={applied}
        onRemove={() => setStatus('')}
        onClearAll={() => {
          setStatus('')
          setSearch('')
          setPage(1)
        }}
        search={
          <Input
            type="search"
            placeholder="Search name or ID"
            aria-label="Search students"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPage(1)
            }}
          />
        }
      >
        <Select
          value={status || 'ALL'}
          onValueChange={(next) => {
            setStatus(next === 'ALL' ? '' : (next as StudentStatus))
            setPage(1)
          }}
        >
          <SelectTrigger aria-label="Filter by status" className="sm:w-48">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">All statuses</SelectItem>
            {STATUSES.map((value) => (
              <SelectItem key={value} value={value}>
                {statusLabel('studentStatus', value)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FilterBar>

      {query.isPending ? (
        <LoadingState variant={isTableViewport ? 'table' : 'cards'} rows={6} />
      ) : query.isError ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No students match"
          description={
            search || status
              ? 'Try a different search or clear the filters.'
              : 'Admit the first student to get started.'
          }
          {...(can(PERMISSIONS.studentsCreate)
            ? {
                action: (
                  <Button asChild>
                    <Link to={ROUTES.studentNew}>New student</Link>
                  </Button>
                ),
              }
            : {})}
        />
      ) : (
        <>
          {isTableViewport ? (
            <DataTable
              rows={rows}
              columns={columns}
              rowKey={(row) => row.id}
              sort={sort}
              onSortChange={setSort}
              onRowClick={(row) => void navigate(ROUTES.student(row.id))}
            />
          ) : (
            <RecordCardList
              rows={rows}
              columns={columns}
              rowKey={(row) => row.id}
              rowLabel={(row) => row.name}
              onRowClick={(row) => void navigate(ROUTES.student(row.id))}
            />
          )}

          {query.data ? (
            <Pagination
              state={{
                page: query.data.page,
                pageSize: query.data.pageSize,
                total: query.data.total,
                totalPages: query.data.totalPages,
              }}
              onPageChange={setPage}
              onPageSizeChange={(next) => {
                setPageSize(next)
                setPage(1)
              }}
            />
          ) : null}
        </>
      )}
    </div>
  )
}
