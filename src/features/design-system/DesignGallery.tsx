import { ChevronDown, Download, Plus, Trash2, Wallet } from 'lucide-react'
import { useState } from 'react'

import { DataList, type AdminColumn } from '@/components/data'
import {
  BeltChip,
  CopyableId,
  DateTime,
  KeyValueGrid,
  MoneyAmount,
  MonthLabel,
  PageHeader,
  PaymentMethod,
  StatusBadge,
} from '@/components/display'
import {
  ConfirmActionDialog,
  EmptyState,
  ErrorState,
  ForbiddenState,
  LoadingState,
  Spinner,
} from '@/components/feedback'
import { FormField, FormGrid, FormSection } from '@/components/form'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/cn'
import { BELTS } from '@/lib/status'

import { DEMO_FEE_ROWS, type DemoFeeRow } from './demoData'
import { GallerySection, Row, Swatch } from './sections'

const RAMPS = [
  { name: 'red (brand / primary)', prefix: 'red' },
  { name: 'ember (destructive only)', prefix: 'ember' },
  { name: 'ink (shell, text)', prefix: 'ink' },
  { name: 'green (paid, verified)', prefix: 'green' },
  { name: 'amber (partial, pending)', prefix: 'amber' },
  { name: 'sky (info)', prefix: 'sky' },
] as const

const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const

const TYPE_STEPS = [
  { token: 'text-display', label: 'Display 40 — the amount due' },
  { token: 'text-h1', label: 'Heading 1 — 28' },
  { token: 'text-h2', label: 'Heading 2 — 24' },
  { token: 'text-h3', label: 'Heading 3 — 20' },
  { token: 'text-h4', label: 'Heading 4 — 16' },
  { token: 'text-body', label: 'Body 14 — the default' },
  { token: 'text-body-strong', label: 'Body strong 14/500 — labels' },
  { token: 'text-caption', label: 'Caption 12 — secondary' },
  { token: 'text-overline', label: 'Overline 10 — section labels' },
  { token: 'text-mono font-mono', label: 'Mono 13 — KKS-0001' },
] as const

const COLUMNS: readonly AdminColumn<DemoFeeRow>[] = [
  {
    id: 'studentName',
    header: 'Student',
    card: 'title',
    sticky: true,
    sortable: true,
    cell: (row) => (
      <div className="min-w-0 space-y-1">
        <p className="truncate text-body-strong">{row.studentName}</p>
        <CopyableId value={row.studentCode} />
      </div>
    ),
  },
  {
    id: 'belt',
    header: 'Belt',
    cell: (row) => <BeltChip belt={row.belt} size="sm" />,
  },
  {
    id: 'month',
    header: 'Month',
    sortable: true,
    cell: (row) => <MonthLabel year={row.year} month={row.month} variant="short" />,
  },
  {
    id: 'feePaisa',
    header: 'Fee',
    align: 'right',
    cell: (row) => <MoneyAmount paisa={row.feePaisa} />,
  },
  {
    id: 'paidPaisa',
    header: 'Paid',
    align: 'right',
    /*
     * A zero is never green. Colouring "৳0 paid" as a success is exactly the
     * misread this column exists to prevent.
     */
    cell: (row) => (
      <MoneyAmount paisa={row.paidPaisa} tone={row.paidPaisa > 0 ? 'paid' : 'muted'} />
    ),
  },
  {
    id: 'duePaisa',
    header: 'Due',
    align: 'right',
    sortable: true,
    cell: (row) => (
      <MoneyAmount paisa={row.duePaisa} tone={row.duePaisa > 0 ? 'due' : 'muted'} />
    ),
  },
  {
    id: 'status',
    header: 'Status',
    card: 'status',
    cell: (row) => <StatusBadge domain="feeStatus" value={row.status} />,
  },
]

/**
 * The living design system.
 *
 * Dev-only (plan.md §4). Its job is to be the one place every token, type
 * step, state and component can be seen together — if something looks wrong
 * here it is wrong everywhere, and if a component is not on this page nobody
 * can tell whether it still matches the system.
 */
export default function DesignGallery() {
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [motionOpen, setMotionOpen] = useState(true)

  return (
    <div className="space-y-12 pb-24">
      <PageHeader
        title="Kyokushin design system"
        description="Every token, type step and component in one place. No hex value exists outside tokens.css — if you need a colour that is not here, add it there first."
        actions={
          <>
            <Button variant="secondary">
              <Download /> Export
            </Button>
            <Button>
              <Plus /> Primary action
            </Button>
          </>
        }
      />

      {/* ---------------------------------------------------------------- */}
      <GallerySection
        id="ramps"
        order={0}
        title="Colour ramps"
        description="Raw steps exist for charts and belt markers. Components consume the semantic aliases below, never these."
      >
        {RAMPS.map((ramp) => (
          <div key={ramp.prefix} className="space-y-2">
            <p className="text-overline text-foreground-muted uppercase">{ramp.name}</p>
            <div className="flex flex-wrap gap-2">
              {STEPS.map((step) => (
                <Swatch
                  key={step}
                  name={`${ramp.prefix}-${step}`}
                  varName={`--color-${ramp.prefix}-${step}`}
                />
              ))}
            </div>
          </div>
        ))}
      </GallerySection>

      {/* ---------------------------------------------------------------- */}
      <GallerySection
        id="semantic"
        order={1}
        title="Semantic tokens"
        description="The component API. Measured contrast is noted where it constrains use."
      >
        <Row label="Surfaces">
          <Swatch name="background" varName="--color-background" />
          <Swatch name="surface-muted" varName="--color-surface-muted" />
          <Swatch name="surface-sunken" varName="--color-surface-sunken" />
          <Swatch name="border" varName="--color-border" />
          <Swatch name="border-strong" varName="--color-border-strong" />
        </Row>

        <Row label="Text on white">
          <div className="space-y-1">
            <p className="text-body text-foreground">foreground — 17.23:1</p>
            <p className="text-body text-foreground-muted">foreground-muted — 5.00:1</p>
            <p className="text-body text-foreground-subtle">
              foreground-subtle — 2.45:1 · disabled and placeholder ONLY, never real
              text
            </p>
          </div>
        </Row>

        <Row label="Action and status">
          <Swatch name="primary" varName="--color-primary" contrast="5.97:1 on white" />
          <Swatch
            name="danger-strong"
            varName="--color-danger-strong"
            contrast="5.21:1 on white"
          />
          <Swatch name="success" varName="--color-success" />
          <Swatch name="warning" varName="--color-warning" />
          <Swatch name="info" varName="--color-info" />
          <Swatch name="neutral" varName="--color-neutral" />
        </Row>
      </GallerySection>

      {/* ---------------------------------------------------------------- */}
      <GallerySection
        id="shell"
        order={2}
        title="Shell surfaces"
        description="The sidebar is read for hours, so it stays quiet. The sign-in field is looked at for seconds, so it can carry depth — and the kanku mark."
      >
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex h-48 flex-col justify-between rounded-lg sidebar-surface p-4">
            <p className="text-h4 text-sidebar-foreground">
              Kyokushin<span className="font-normal text-sidebar-muted"> Admin</span>
            </p>
            <div className="space-y-1">
              <p className="rounded-md bg-sidebar-active px-3 py-2 text-body-strong text-sidebar-active-foreground">
                Active item — 5.97:1
              </p>
              <p className="px-3 py-2 text-body text-sidebar-muted">
                Inactive item — 7.04:1
              </p>
            </div>
          </div>
          <div className="flex h-48 items-center justify-center rounded-lg auth-surface p-4">
            <p className="text-h3 text-sidebar-foreground">Sign-in surface</p>
          </div>
        </div>
      </GallerySection>

      {/* ---------------------------------------------------------------- */}
      <GallerySection
        id="type"
        order={3}
        title="Typography"
        description="One scale for both shells. Roboto for Latin, Noto Sans Bengali for Bangla — the fallback is automatic because Roboto has no Bengali glyphs."
      >
        <div className="space-y-3">
          {TYPE_STEPS.map((step) => (
            <div key={step.token} className="flex flex-wrap items-baseline gap-4">
              <code className="w-44 shrink-0 text-caption text-foreground-muted">
                {step.token}
              </code>
              <span className={step.token}>{step.label}</span>
            </div>
          ))}
        </div>

        <Row label="Bangla and Latin on the same scale">
          <div className="space-y-2">
            <p className="text-h3">সাদিয়া ইসলাম · Sadia Islam</p>
            <p className="text-body">
              ঢাকা, বাংলাদেশ — monthly fee ৳1,000 for September 2026
            </p>
            <p className="text-caption text-foreground-muted">
              অভিভাবক: মোঃ রহমান · Guardian: Md Rahman
            </p>
          </div>
        </Row>

        <Row label="Tabular numerals — fee columns must line up">
          <div className="space-y-0.5 tabular text-body">
            <p>৳1,000</p>
            <p>৳11,250</p>
            <p>৳3,000.50</p>
          </div>
        </Row>
      </GallerySection>

      {/* ---------------------------------------------------------------- */}
      <GallerySection
        id="belts"
        order={4}
        title="Belts"
        description="Kyokushin kyu order. The chip is neutral and the belt colour is a ringed dot — white, orange and yellow cannot carry readable text (1.07:1, 2.82:1, 1.70:1), and the label is always present so colour is never the only cue."
      >
        <Row>
          {BELTS.map((belt) => (
            <BeltChip key={belt} belt={belt} />
          ))}
        </Row>
        <Row label="Compact, for table rows">
          {BELTS.map((belt) => (
            <BeltChip key={belt} belt={belt} size="sm" />
          ))}
        </Row>
        <Row label="Unknown value degrades, never crashes">
          <BeltChip belt="PURPLE_STRIPE" />
          <BeltChip belt={null} />
        </Row>
      </GallerySection>

      {/* ---------------------------------------------------------------- */}
      <GallerySection
        id="status"
        order={5}
        title="Status"
        description="Every label and tone comes from lib/status.ts. A page never invents one, and an unrecognised backend enum degrades to a neutral badge."
      >
        <Row label="Fee status">
          {['PAID', 'PARTIAL', 'DUE', 'UPCOMING', 'WAIVED'].map((value) => (
            <StatusBadge key={value} domain="feeStatus" value={value} />
          ))}
        </Row>
        <Row label="Payment status — SUBMITTED is deliberately not green">
          {['SUBMITTED', 'VERIFIED', 'REJECTED', 'REFUNDED'].map((value) => (
            <StatusBadge key={value} domain="paymentStatus" value={value} />
          ))}
        </Row>
        <Row label="Student status">
          {['ACTIVE', 'LEAVE', 'LEFT'].map((value) => (
            <StatusBadge key={value} domain="studentStatus" value={value} />
          ))}
        </Row>
        <Row label="Roles">
          {['SUPER_ADMIN', 'FEE_OFFICER', 'INSTRUCTOR', 'PARENT'].map((value) => (
            <StatusBadge key={value} domain="role" value={value} />
          ))}
        </Row>
        <Row label="Dot variant, and an unknown value">
          <StatusBadge domain="feeStatus" value="DUE" variant="dot" />
          <StatusBadge domain="feeStatus" value="SOME_NEW_STATE" />
        </Row>
        <Row label="Payment methods">
          {['BKASH', 'NAGAD', 'BANK', 'CARD', 'CASH'].map((value) => (
            <PaymentMethod key={value} method={value} />
          ))}
        </Row>
      </GallerySection>

      {/* ---------------------------------------------------------------- */}
      <GallerySection
        id="money"
        order={6}
        title="Money"
        description="Integer paisa in, formatted taka out. No arithmetic happens in a component."
      >
        <Row>
          <MoneyAmount paisa={0} tone="muted" />
          <MoneyAmount paisa={100_000} />
          <MoneyAmount paisa={100_050} />
          <MoneyAmount paisa={1_125_000} showPaisa />
          <MoneyAmount paisa={-50_000} tone="due" />
        </Row>
        <Row label="The one number a parent must see first">
          <MoneyAmount paisa={300_000} size="display" tone="due" />
        </Row>
      </GallerySection>

      {/* ---------------------------------------------------------------- */}
      <GallerySection
        id="motion"
        order={7}
        title="Motion"
        description="Ported verbatim from the reference. Open the group below to see the 160ms collapsible the sidebar sub-menus use in Phase 2 — the chevron turns on the same duration so the two read as one gesture. Turn on Reduce Motion in your OS and everything here becomes instant."
      >
        <div className="max-w-md rounded-lg border border-border bg-surface p-2">
          <Collapsible open={motionOpen} onOpenChange={setMotionOpen}>
            <CollapsibleTrigger className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-body transition-colors hover:bg-surface-muted">
              <Wallet className="size-5 shrink-0" />
              <span className="flex-1 text-left">Fees</span>
              <ChevronDown
                className={cn(
                  'size-4 shrink-0 transition-transform duration-[160ms]',
                  motionOpen ? 'rotate-0' : '-rotate-90',
                )}
                aria-hidden="true"
              />
            </CollapsibleTrigger>
            <CollapsibleContent className="collapsible-panel">
              <ul className="mt-1 ml-5 space-y-0.5 border-l border-border pl-3">
                {['Monthly ledger', 'Payments', 'Receipts'].map((label) => (
                  <li
                    key={label}
                    className="rounded-md px-3 py-1.5 text-caption text-foreground-muted"
                  >
                    {label}
                  </li>
                ))}
              </ul>
            </CollapsibleContent>
          </Collapsible>
        </div>

        <Row label="The entrance every section on this page just used">
          <p className="max-w-2xl text-body text-foreground-muted">
            12px up, fade in, 500ms ease-out, staggered 60ms per block and capped at ten
            steps. Reload to watch it again.
          </p>
        </Row>
      </GallerySection>

      {/* ---------------------------------------------------------------- */}
      <GallerySection
        id="buttons"
        order={8}
        title="Buttons"
        description="Primary is the brand red. Destructive is ember — a different hue — and additionally carries an icon, trailing placement and a confirmation dialog, because hue is never the only cue."
      >
        <Row label="Variants">
          <Button>Pay now</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="outline">Outline</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="danger">
            <Trash2 /> Reject payment
          </Button>
          <Button variant="link">Link</Button>
        </Row>
        <Row label="Sizes">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
          <Button size="icon" aria-label="Add">
            <Plus />
          </Button>
        </Row>
        <Row label="States">
          <Button loading>Verifying</Button>
          <Button disabled>Disabled</Button>
        </Row>
        <Row label="Primary beside destructive — the pair to keep checking">
          <Button>Verify payment</Button>
          <Button variant="danger">
            <Trash2 /> Reject
          </Button>
        </Row>
      </GallerySection>

      {/* ---------------------------------------------------------------- */}
      <GallerySection
        id="forms"
        order={9}
        title="Form controls"
        description="One focus ring, set unlayered in globals.css so it beats shadcn's own outline-none. Tab through this section to check it."
      >
        <FormSection
          title="Record a payment"
          description="The shape the admin cash-entry form will take in Phase 4."
          contentClassName="space-y-5"
        >
          <FormGrid>
            <FormField label="Student" id="g-student" required>
              <Input id="g-student" placeholder="KKS-0001" />
            </FormField>
            <FormField
              label="Amount"
              id="g-amount"
              required
              hint="Taka. Partial payments are allowed."
            >
              <Input id="g-amount" inputMode="numeric" placeholder="1000" />
            </FormField>
            <FormField label="Method" id="g-method">
              <Select>
                <SelectTrigger id="g-method">
                  <SelectValue placeholder="Select a method" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="BKASH">bKash</SelectItem>
                  <SelectItem value="NAGAD">Nagad</SelectItem>
                  <SelectItem value="BANK">Bank</SelectItem>
                  <SelectItem value="CASH">Cash</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <FormField
              label="Transaction ID"
              id="g-txn"
              error="This transaction ID has already been recorded."
            >
              <Input id="g-txn" defaultValue="8N7A2KD91" aria-invalid />
            </FormField>
          </FormGrid>

          <FormField label="Note" id="g-note">
            <Textarea id="g-note" rows={3} placeholder="Optional" />
          </FormField>

          <Row label="Toggles">
            <span className="flex items-center gap-2">
              <Checkbox id="g-check" defaultChecked />
              <Label id="g-check">Send receipt by email</Label>
            </span>
            <span className="flex items-center gap-2">
              <Switch id="g-switch" defaultChecked />
              <Label id="g-switch">Reminders enabled</Label>
            </span>
          </Row>

          <RadioGroup defaultValue="full" className="flex gap-6">
            <span className="flex items-center gap-2">
              <RadioGroupItem value="full" id="g-full" />
              <Label id="g-full">Full amount</Label>
            </span>
            <span className="flex items-center gap-2">
              <RadioGroupItem value="partial" id="g-partial" />
              <Label id="g-partial">Partial</Label>
            </span>
          </RadioGroup>
        </FormSection>
      </GallerySection>

      {/* ---------------------------------------------------------------- */}
      <GallerySection
        id="data"
        order={10}
        title="Lists"
        description="One column definition, two renderers. Narrow the window past 1024px and this table becomes record cards from the same config."
      >
        <DataList
          rows={DEMO_FEE_ROWS}
          columns={COLUMNS}
          rowKey={(row) => row.id}
          rowLabel={(row) => row.studentName}
          sort={{ field: 'duePaisa', direction: 'desc' }}
        />
      </GallerySection>

      {/* ---------------------------------------------------------------- */}
      <GallerySection
        id="states"
        order={11}
        title="States"
        description="Every data surface handles all four. DataList renders them for free, so no page can forget one."
      >
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Loading</CardTitle>
            </CardHeader>
            <CardContent>
              <LoadingState />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Empty</CardTitle>
            </CardHeader>
            <CardContent>
              <EmptyState
                title="No payments yet"
                description="Payments appear here once a parent submits one."
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Error</CardTitle>
            </CardHeader>
            <CardContent>
              <ErrorState correlationId="req_7f3a91c2" onRetry={() => {}} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Forbidden</CardTitle>
            </CardHeader>
            <CardContent>
              <ForbiddenState />
            </CardContent>
          </Card>
        </div>

        <Row label="Skeletons and spinner">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="size-10 rounded-full" />
          <Spinner />
        </Row>
      </GallerySection>

      {/* ---------------------------------------------------------------- */}
      <GallerySection
        id="misc"
        order={12}
        title="Display pieces"
        description="The small components that keep a record page consistent."
      >
        <Row label="Alerts">
          <Alert className="max-w-xl">
            <AlertTitle>September fees generated</AlertTitle>
            <AlertDescription>
              94 students were billed ৳94,000 in total.
            </AlertDescription>
          </Alert>
        </Row>

        <Row label="Badges, IDs, dates">
          <Badge>Badge</Badge>
          <CopyableId value="KKS-RCP-2026-0001" />
          <DateTime value="2026-09-19T10:30:00Z" />
          <DateTime value="2026-09-19T10:30:00Z" relative />
          <MonthLabel year={2026} month={9} />
        </Row>

        <div className="max-w-2xl">
          <KeyValueGrid
            items={[
              { label: 'Student', value: 'Tanvir Rahman' },
              { label: 'Student ID', value: <CopyableId value="KKS-0001" /> },
              { label: 'Belt', value: <BeltChip belt="ORANGE" /> },
              { label: 'Monthly fee', value: <MoneyAmount paisa={100_000} /> },
              {
                label: 'Outstanding',
                value: <MoneyAmount paisa={300_000} tone="due" />,
              },
              {
                label: 'Admitted',
                value: <DateTime value="2025-01-12" variant="date" />,
              },
            ]}
          />
        </div>

        <Row label="Confirmation — every destructive action goes through this">
          <Button variant="danger" onClick={() => setConfirmOpen(true)}>
            <Trash2 /> Reject payment
          </Button>
        </Row>
        <ConfirmActionDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Reject payment"
          target="৳1,000 via bKash · 8N7A2KD91 · Tanvir Rahman (KKS-0001)"
          effect="The parent is told the payment was not accepted and September stays unpaid. The transaction is not reversed — any money already sent must be refunded separately."
          severity="critical"
          confirmLabel="Reject payment"
          onConfirm={() => setConfirmOpen(false)}
        />
      </GallerySection>
    </div>
  )
}
