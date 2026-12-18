import { Link } from 'react-router'
import { History, FileText, ExternalLink, Loader2, ChevronLeft, ChevronRight, Trash2 } from '@/components/ui/glyphs'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { deleteUploadConsequence, rowsAddedLine, uploadStatusView } from '@/lib/uploadMessages'
import { useUploadHistory, type UploadHistoryCardProps } from '@/components/upload/history/useUploadHistory'
import { uploadSourceLabel, viewLinkLabel } from '@/components/upload/history/uploadLabels'

export function UploadHistoryCard(props: UploadHistoryCardProps) {
  const model = useUploadHistory(props)
  const {
    canRemove, uploads, setPage, loading, error, setRetryKey, pendingDelete, setPendingDelete,
    deleting, deleteError, setDeleteError, deleteDialogRef, confirmDelete, total, currentPage,
    pages, rowStart, rowEnd,
  } = model

  return (
    <>
      <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-guava-red-text" />
          <CardTitle>Upload history</CardTitle>
        </div>
        <CardDescription>
          Every CSV/XLSX you've imported, newest first. Click an entry to view the imported rows or
          download the original file.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading && (
          <div className="loading-feedback flex items-center gap-2 text-sm text-muted">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading...
          </div>
        )}
        {!loading && error && (
          <div className="rounded-lg border border-danger/30 bg-danger/10 p-3" role="alert">
            <p className="text-sm text-danger">Upload history could not be loaded.</p>
            <Button type="button" variant="outline" size="sm" className="mt-3" onClick={() => setRetryKey((key) => key + 1)}>
              Try again
            </Button>
          </div>
        )}
        {!loading && !error && uploads.length === 0 && (
          <p className="text-sm text-muted">No uploads yet. Drop a CSV in the card above to get started.</p>
        )}
        {!loading && !error && uploads.length > 0 && (
          <div className="space-y-3">
            <p className="text-xs text-muted">
              Showing {rowStart.toLocaleString('en-ZA')}-{rowEnd.toLocaleString('en-ZA')} of {total.toLocaleString('en-ZA')} imports
            </p>
            <div className="max-h-96 overflow-auto" role="region" aria-label="Upload history" tabIndex={0}>
              <table id="upload-history" className="upload-log w-full text-sm [&_th]:whitespace-nowrap [&_th]:pr-4 [&_td]:pr-4">
                <caption className="sr-only">Files imported into Your Guava, newest first</caption>
                <thead>
                  <tr className="text-left text-muted text-xs">
                    <th className="py-2">File</th>
                    <th>Mapping</th>
                    <th>Rows imported</th>
                    <th>Date range</th>
                    <th>Status</th>
                    <th>Uploaded</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {uploads.map((u) => (
                    <tr key={u._id} className="border-t border-border">
                      <td className="py-2 flex items-center gap-2"><FileText className="w-3.5 h-3.5 text-muted" />{u.fileName}</td>
                      <td>{uploadSourceLabel(u)}</td>
                      <td>{u.stats.imported}</td>
                      <td className="text-muted">
                        {u.dateRange?.firstDate ? new Date(u.dateRange.firstDate).toLocaleDateString('en-ZA') : '—'}
                        {' → '}
                        {u.dateRange?.lastDate ? new Date(u.dateRange.lastDate).toLocaleDateString('en-ZA') : '—'}
                      </td>
                      <td>
                        {(() => {
                          const badge = uploadStatusView(u)
                          // A real failure shows its reason; anything else gets the same one-line
                          // count the upload's page shows ("2 of 5 rows added; 3 already imported.").
                          const reason = badge.tone === 'destructive' ? u.errorMessage : null
                          const line = reason ? null : rowsAddedLine(u)
                          return (
                            <>
                              <Badge variant={badge.tone}>{badge.label}</Badge>
                              {reason && (
                                <span
                                  className="mt-1 block max-w-60 truncate text-xs text-guava-red-text"
                                  title={reason}
                                >
                                  {reason}
                                </span>
                              )}
                              {line && (
                                <span className="mt-1 block max-w-60 truncate text-xs text-muted" title={line}>
                                  {line}
                                </span>
                              )}
                            </>
                          )
                        })()}
                      </td>
                      <td className="text-muted">{new Date(u.createdAt).toLocaleString('en-ZA')}</td>
                      <td>
                        <Link
                          to={`/uploads/${u._id}`}
                          aria-label={viewLinkLabel(u)}
                          className="text-guava-red-text hover:underline inline-flex min-h-6 items-center gap-1 rounded px-2 py-1 -mx-2"
                        >
                          View <ExternalLink className="w-3 h-3" />
                        </Link>
                        {canRemove && u.stats.imported === 0 && u.status !== 'deleted' && (
                          <button
                            type="button"
                            onClick={() => { setDeleteError(null); setPendingDelete(u) }}
                            aria-label={`Remove ${u.fileName} from history`}
                            className="ml-3 inline-flex min-h-6 items-center gap-1 rounded px-2 py-1 text-muted hover:text-guava-red-text"
                          >
                            <Trash2 className="h-3 w-3" /> Remove
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pages > 1 && (
              <div className="flex items-center justify-between gap-3 border-t border-border pt-3 text-sm text-muted">
                <span>Page {currentPage.toLocaleString('en-ZA')} of {pages.toLocaleString('en-ZA')}</span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="Previous page of uploads"
                    onClick={() => setPage(Math.max(1, currentPage - 1))}
                    disabled={loading || currentPage <= 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label="Next page of uploads"
                    onClick={() => setPage(Math.min(pages, currentPage + 1))}
                    disabled={loading || currentPage >= pages}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>

      {pendingDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-dim px-4 py-6">
          <div
            ref={deleteDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-upload-title"
            className="w-full max-w-md rounded-xl border border-border bg-surface p-5"
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 rounded-lg border border-danger/40 bg-danger/20 p-2 text-guava-red-text">
                <Trash2 className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 id="remove-upload-title" className="text-lg font-semibold text-text">
                  Remove this upload?
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {deleteUploadConsequence(pendingDelete.fileName, pendingDelete.stats.imported)}
                </p>
                {deleteError && (
                  <p role="alert" className="mt-3 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-guava-red-text">
                    {deleteError}
                  </p>
                )}
              </div>
            </div>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => setPendingDelete(null)} disabled={deleting}>
                Cancel
              </Button>
              <Button onClick={confirmDelete} disabled={deleting}>
                {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
                Remove upload
              </Button>
            </div>
          </div>
        </div>
      )}
      </>
  )
}

export { isDuplicateUploadMessage, statusLabel, uploadSourceLabel } from './history/uploadLabels'
