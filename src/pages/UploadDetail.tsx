import { Loader2, Download, ArrowLeft, ChevronLeft, ChevronRight } from '@/components/ui/glyphs'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { uploadSourceLabel } from '@/components/upload/UploadHistoryCard'
import { isDuplicateUploadMessage, rowsAddedLine, skippedRowSentences, uploadStatusView } from '@/lib/uploadMessages'
import { formatZARCents } from '@/lib/money'
import { useReceipt } from '@/pages/receipts/useReceipt'
import { ReceiptActions } from '@/pages/receipts/ReceiptActions'
import { ReceiptDialogs } from '@/pages/receipts/ReceiptDialogs'
import { formatRawPreview } from '@/pages/receipts/receiptTools'
import { Stat } from '@/pages/receipts/Stat'

export default function UploadDetail() {
  const model = useReceipt()
  const {
    navigate, upload, downloadUrl, rows, rowsPagination, tab, setTab, loading, detailError,
    detailRetryable, setDetailReloadToken, rowsLoading, rowsError, loadRowsPage,
  } = model

  if (loading) {
    return (
      <AppLayout title="Upload">
        <div className="loading-feedback flex items-center gap-2 text-sm text-muted"><Loader2 className="w-4 h-4 animate-spin" /> Loading...</div>
      </AppLayout>
    )
  }

  if (!upload) {
    return (
      <AppLayout title="Upload">
        <div className="space-y-4">
          <Button variant="ghost" size="sm" onClick={() => navigate('/data-health')}>
            <ArrowLeft className="w-4 h-4" /> Back to Data Health
          </Button>
          <div className="rounded-lg border border-danger/30 bg-danger/10 p-4 text-sm text-danger" role="alert">
            <p>{detailError || 'Upload details could not be loaded.'}</p>
            {detailRetryable && <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => setDetailReloadToken((current) => current + 1)}
            >
              Try again
            </Button>}
          </div>
        </div>
      </AppLayout>
    )
  }

  const rowStart = rowsPagination.total === 0 ? 0 : (rowsPagination.page - 1) * rowsPagination.limit + 1
  const rowEnd = Math.min(rowsPagination.page * rowsPagination.limit, rowsPagination.total)
  const showPagination = rowsPagination.total > rowsPagination.limit
  const rowsSummary = rowsLoading
    ? 'Loading transactions...'
    : rowsPagination.total === 0
      ? 'No imported transactions found for this upload.'
      : `Showing ${rowStart.toLocaleString('en-ZA')}-${rowEnd.toLocaleString('en-ZA')} of ${rowsPagination.total.toLocaleString('en-ZA')} imported transactions`
  const rowErrors = upload.rowErrors || []
  const rowErrorTotal = Math.max(upload.stats.errors || 0, rowErrors.length)
  const hiddenRowErrorCount = Math.max(rowErrorTotal - rowErrors.length, 0)
  const pending = upload.status === 'pending_mapping'
  const statusView = uploadStatusView(upload)
  const addedLine = rowsAddedLine(upload)

  return (
    <AppLayout title={upload.fileName}>
      <div className="space-y-4">
        <Button variant="ghost" size="sm" onClick={() => navigate('/data-health')}>
          <ArrowLeft className="w-4 h-4" /> Back to Data Health
        </Button>

        <Card>
          <CardHeader className="upload-heading flex flex-row items-start justify-between">
            {pending && <img src="/art/studio/sales.webp" width="720" height="720" alt="" />}
            <div>
              <CardTitle>{upload.fileName}</CardTitle>
              <p className="text-sm text-muted mt-1">
                Uploaded {new Date(upload.createdAt).toLocaleString('en-ZA')} • {uploadSourceLabel(upload)}
              </p>
            </div>
            <Badge variant={statusView.tone}>{statusView.label}</Badge>
          </CardHeader>
          <CardContent>
            {!pending && statusView.label !== 'Already imported' && <div className="upload-facts grid grid-cols-4 gap-3">
              <Stat label="Imported" value={upload.stats.imported} />
              <Stat label="Skipped" value={upload.stats.skipped} />
              <Stat label="Errors" value={upload.stats.errors} />
              <Stat label="Total rows" value={upload.stats.totalRows} />
            </div>}
            {!pending && addedLine && <p className="mt-3 text-sm text-text">{addedLine}</p>}
            {/* errorMessage was fetched and discarded, so a failed import showed the
                word 'Failed' and nothing an owner could act on. A duplicate is not a
                failure (Q-14): the line above already says it, or a refused remap is a note. */}
            {upload.errorMessage && !isDuplicateUploadMessage(upload.errorMessage) && (
              <p role="alert" className="mt-3 rounded-lg border border-guava-red/40 bg-guava-red-surface p-3 text-sm text-guava-red-text">
                {upload.errorMessage}
              </p>
            )}
            {upload.errorMessage && isDuplicateUploadMessage(upload.errorMessage) && upload.stats.imported > 0 && (
              <p className="mt-3 text-sm text-muted">{upload.errorMessage}</p>
            )}
            {skippedRowSentences(upload.stats.skippedByReason, upload.overlap).map((sentence) => (
              <p key={sentence} className="mt-3 text-sm text-muted">{sentence}</p>
            ))}
            {upload.dateRange?.firstDate && (
              <p className="text-sm text-muted mt-3">
                Date range: {new Date(upload.dateRange.firstDate).toLocaleDateString('en-ZA')}
                {' → '}
                {new Date(upload.dateRange.lastDate!).toLocaleDateString('en-ZA')}
              </p>
            )}
            {downloadUrl && tab !== 'file' && (
              <div className="mt-3">
                <Button asChild variant="outline" size="sm">
                  <a href={downloadUrl} target="_blank" rel="noreferrer">
                    <Download className="w-4 h-4" /> Download original file
                  </a>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>

        {rowErrors.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Rows needing attention</CardTitle>
              <p className="text-sm text-muted mt-1">
                Showing {rowErrors.length.toLocaleString('en-ZA')} of {rowErrorTotal.toLocaleString('en-ZA')} import errors
                {hiddenRowErrorCount > 0 && `; ${hiddenRowErrorCount.toLocaleString('en-ZA')} more were counted.`}
              </p>
            </CardHeader>
            <CardContent className="overflow-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted text-xs">
                    <th className="py-2">Row</th>
                    <th>Reason</th>
                    <th>Raw values</th>
                  </tr>
                </thead>
                <tbody>
                  {rowErrors.map((rowError, index) => (
                    <tr key={`${rowError.rowNumber || 'row'}-${index}`} className="border-t border-border">
                      <td className="py-2 font-medium text-text">{rowError.rowNumber || '-'}</td>
                      <td className="pr-4">{rowError.reason}</td>
                      <td className="max-w-[36rem] break-words text-xs text-muted">
                        {formatRawPreview(rowError.raw)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        )}

        <div className="receipt-switch flex gap-2">
          <Button aria-pressed={tab === 'rows'} variant={tab === 'rows' ? 'success' : 'outline'} size="sm" onClick={() => setTab('rows')}>
            {pending ? 'Overview' : 'Transactions'}
          </Button>
          <Button aria-pressed={tab === 'file'} variant={tab === 'file' ? 'success' : 'outline'} size="sm" onClick={() => setTab('file')}>
            Original file
          </Button>
        </div>

        {!pending && tab === 'rows' && (
          <Card>
            <CardHeader className="flex flex-row items-start justify-between gap-3">
              <div>
                <CardTitle>Transactions</CardTitle>
                <p className="text-sm text-muted mt-1">{rowsSummary}</p>
              </div>
              {rowsLoading && <Loader2 className="h-4 w-4 animate-spin text-muted" />}
            </CardHeader>
            <CardContent className="space-y-4">
              {rowsError ? (
                <div className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
                  <p>{rowsError}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-3"
                    onClick={() => loadRowsPage(rowsPagination.page)}
                    disabled={rowsLoading}
                  >
                    Try again
                  </Button>
                </div>
              ) : rows.length === 0 && statusView.label === 'Already imported' ? (
                <Button variant="outline" onClick={() => navigate('/data-health#upload-history')}>View upload history</Button>
              ) : (
                <div role="region" aria-label="Imported transactions table" tabIndex={0} className="overflow-x-auto rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-guava-green">
                  <table className="receipt-list w-full text-sm">
                    <thead>
                      <tr className="text-left text-muted text-xs">
                        <th className="py-2 pr-4">Date</th>
                        <th className="pr-4">Receipt</th>
                        <th className="pr-4">Items</th>
                        <th className="text-right whitespace-nowrap">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r._id} className="border-t border-border">
                          <td className="py-2 pr-4 whitespace-nowrap">{new Date(r.date).toLocaleString('en-ZA')}</td>
                          <td className="pr-4 whitespace-nowrap">{r.receiptId || '—'}</td>
                          <td className="min-w-48 pr-4">{(r.items ?? []).map((i) => `${i.quantity} × ${i.name}`).join(', ')}</td>
                          <td className="text-right whitespace-nowrap">{formatZARCents(r.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {showPagination && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-sm text-muted">
                  <span>
                    Page {rowsPagination.page.toLocaleString('en-ZA')} of {rowsPagination.pages.toLocaleString('en-ZA')}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label="Previous page"
                      onClick={() => loadRowsPage(rowsPagination.page - 1)}
                      disabled={rowsLoading || rowsPagination.page <= 1}
                    >
                      <ChevronLeft className="h-4 w-4" />
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      aria-label="Next page"
                      onClick={() => loadRowsPage(rowsPagination.page + 1)}
                      disabled={rowsLoading || rowsPagination.page >= rowsPagination.pages}
                    >
                      Next
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <ReceiptActions model={model} />
      </div>

      <ReceiptDialogs model={model} />
    </AppLayout>
  )
}
