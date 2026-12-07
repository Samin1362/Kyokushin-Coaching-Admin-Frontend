import { Mail, MailX, Printer } from 'lucide-react'
import { useParams } from 'react-router'

import { ApiError } from '@/api/client'
import { PageHeader } from '@/components/display'
import { ErrorState, LoadingState, NotFoundState } from '@/components/feedback'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

import { Receipt } from './Receipt'
import { useReceipt, type ReceiptDetail } from './queries'

/**
 * Whether the family got a copy.
 *
 * Printing at the desk is the primary hand-over; the email is a copy. So this
 * is a quiet line, not a success banner — EXCEPT when there was no address,
 * which the person at the desk needs to notice while the parent is still in
 * front of them and can give one.
 *
 * `print:hidden` on the wrapper: this is chrome about the document, not part
 * of it, and must not appear on the paper.
 */
function DeliveryNote({ email }: { email: ReceiptDetail['email'] }) {
  if (!email) return null

  if (email.status === 'NO_ADDRESS') {
    return (
      <Alert>
        <MailX />
        <AlertTitle>Not emailed — no address on file</AlertTitle>
        <AlertDescription>
          Hand over the printed copy. Add an email on the student&rsquo;s profile
          and future receipts will be sent automatically.
        </AlertDescription>
      </Alert>
    )
  }

  return (
    <p className="flex items-center gap-2 text-caption text-foreground-muted">
      <Mail className="size-4" aria-hidden="true" />
      Emailed to {email.to}
    </p>
  )
}

export function ReceiptPage() {
  const { receiptId = '' } = useParams()
  const { data, isPending, isError, error, refetch } = useReceipt(receiptId)

  if (error instanceof ApiError && error.status === 404) {
    return <NotFoundState title="Receipt not found" />
  }
  if (isPending) return <LoadingState variant="detail" />
  if (isError) return <ErrorState onRetry={() => void refetch()} />

  return (
    <div className="space-y-6">
      {/* The page's own title and action are chrome; the receipt below is
          the document. */}
      <div className="print:hidden">
        <PageHeader
          title="Receipt"
          description={data.receipt.number}
          actions={
            <Button variant="outline" onClick={() => window.print()}>
              <Printer /> Download PDF
            </Button>
          }
        />
      </div>

      <Receipt detail={data} />

      <div className="space-y-2 print:hidden">
        <DeliveryNote email={data.email} />

        {/*
         * Honest about what the button does. The browser's print dialog saves
         * a PDF; the emailed copy is generated server-side in Phase 10, from
         * this same layout.
         */}
        <p className="text-caption text-foreground-muted">
          Printing opens your browser&rsquo;s print dialog — choose &ldquo;Save as
          PDF&rdquo;.
        </p>
      </div>
    </div>
  )
}
