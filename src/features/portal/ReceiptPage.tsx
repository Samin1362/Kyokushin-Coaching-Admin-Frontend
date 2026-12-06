import { Printer } from 'lucide-react'
import { useParams } from 'react-router'

import { ApiError } from '@/api/client'
import { PageHeader } from '@/components/display'
import { ErrorState, LoadingState, NotFoundState } from '@/components/feedback'
import { Button } from '@/components/ui/button'

import { Receipt } from './Receipt'
import { useReceipt } from './queries'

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

      {/*
       * Honest about what the button does. The browser's print dialog saves a
       * PDF; the school's emailed copy is generated server-side in Phase 10,
       * from this same layout.
       */}
      <p className="text-caption text-foreground-muted print:hidden">
        Opens your browser&rsquo;s print dialog — choose &ldquo;Save as PDF&rdquo;. A
        copy is also emailed to you when a payment is verified.
      </p>
    </div>
  )
}
