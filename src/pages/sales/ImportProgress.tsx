import { Upload, CheckCircle, AlertCircle, Clock, ArrowRight } from '@/components/ui/glyphs'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { overlapSkipMessage } from '@/lib/uploadMessages'
import { cn } from '@/lib/utils'
import { parseDateOnly } from '@/lib/date'
import { MAX_UPLOAD_ROWS } from '@/components/upload/uploadProgress'
import { type useSalesImport } from '@/pages/sales/useSalesImport'

export function ImportProgress({ model }: { model: ReturnType<typeof useSalesImport> }) {
  const {
    isDragging, setIsDragging, setHistoryRefreshKey, uploadState, result, itemsNeedingMatch,
    errorMsg, extraFilesNotice, lastUpload, wizardOpen, onDrop, reset, openFilePicker,
    actualsWereFilled, forwardTarget, importedDaysCount,
  } = model
  return (
    <>
      {extraFilesNotice && (
        <div className="rounded-lg border border-guava-yellow/25 bg-guava-yellow/10 px-3 py-2 text-sm text-guava-yellow" role="status">
          {extraFilesNotice}
        </div>
      )}

      {/* Drop zone. Hidden while the mapping wizard is open so a second
          file cannot be staged underneath the modal, which left the
          wizard showing the new file's headers over the old file's
          mapping. */}
      {uploadState === 'idle' && !wizardOpen && (
        <div
          onDragEnter={(e) => { e.preventDefault(); setIsDragging(true) }}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDrop}
          onClick={openFilePicker}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              openFilePicker()
            }
          }}
          role="button"
          tabIndex={0}
          aria-label="Choose a sales CSV or XLSX file to upload"
          aria-describedby="upload-constraints"
          className={cn(
            'border border-dashed rounded-xl px-3 py-5 sm:p-8 text-center cursor-pointer transition-colors',
            isDragging
              ? 'border-guava-red bg-guava-red/5'
              : 'border-border hover:border-rule hover:bg-surface-2'
          )}
        >
          <div className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
            <Upload className="w-8 h-8 text-muted" />
          </div>
          <p className="text-text font-medium mb-3">
            Drop your sales CSV or XLSX here
          </p>
          <p className="text-muted text-sm">
            <span className="inline-flex min-h-11 items-center rounded-xl bg-action text-on-action px-6 font-semibold">Choose file</span>
          </p>
          {/* Every limit stated before the choice. These used to appear
              only as a rejection after the file had been picked. */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-4">
            <Badge variant="secondary">.csv</Badge>
            <Badge variant="secondary">.xlsx</Badge>
            <Badge variant="secondary">up to 10 MB</Badge>
            <Badge variant="secondary">up to {MAX_UPLOAD_ROWS.toLocaleString('en-ZA')} rows</Badge>
          </div>
          <p id="upload-constraints" className="text-muted text-xs mt-3 max-w-md mx-auto">
            Your export needs a date column, an items or description column, and a total column.
            Longer histories can be uploaded month by month — rows you have already imported are
            skipped automatically.
          </p>
        </div>
      )}

      {/* Success */}
      {uploadState === 'success' && result && (
        <div className="bg-guava-green/5 border border-guava-green/20 rounded-xl p-6" role="status">
          <div className="flex items-start gap-3">
            <CheckCircle className="w-5 h-5 text-guava-green shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-text font-medium mb-3">
                {result.errors > 0 ? 'Import completed with rejected rows' : 'Import successful'}
              </p>
              <p className="text-muted text-sm mb-4">
                Your committed transaction data is safe. Forecast maintenance continues in the background when needed.
              </p>
              {result.replayed && (
                <p className="mb-4 rounded-lg border border-guava-green/20 bg-guava-green/5 px-3 py-2 text-xs text-guava-green">
                  The original response was interrupted, so this completed import was recovered from server status.
                </p>
              )}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                <div className="bg-sheet border border-border rounded-lg p-3 text-center">
                  <p className="text-guava-green text-xl font-bold">{result.imported.toLocaleString()}</p>
                  <p className="text-muted text-xs">imported</p>
                </div>
                <div className="bg-sheet border border-border rounded-lg p-3 text-center">
                  <p className="text-muted text-xl font-bold">{result.skipped.toLocaleString()}</p>
                  <p className="text-muted text-xs">skipped</p>
                </div>
                <div className="bg-sheet border border-border rounded-lg p-3 text-center">
                  <p className={cn('text-xl font-bold', result.errors > 0 ? 'text-guava-yellow' : 'text-muted')}>
                    {result.errors.toLocaleString()}
                  </p>
                  <p className="text-muted text-xs">rejected</p>
                </div>
                <div className="bg-sheet border border-border rounded-lg p-3 text-center">
                  <p className="text-text text-xl font-bold">{result.total.toLocaleString()}</p>
                  <p className="text-muted text-xs">total rows</p>
                </div>
              </div>
              {result.firstDate && result.lastDate && (
                <p className="text-muted text-xs mb-4">
                  Date range: {parseDateOnly(result.firstDate).toLocaleDateString('en-ZA')} → {parseDateOnly(result.lastDate).toLocaleDateString('en-ZA')}
                </p>
              )}
              {result.errors > 0 && (
                <div className="mb-4 rounded-lg border border-guava-yellow/25 bg-guava-yellow/10 p-3">
                  <p className="text-sm font-medium text-guava-yellow">
                    {result.errors.toLocaleString()} row{result.errors === 1 ? '' : 's'} {result.errors === 1 ? 'was' : 'were'} not imported
                  </p>
                  <p className="mt-1 text-xs text-text/80">
                    Everything else is in. Fix the rows below in your export and upload just those
                    — rows already imported are skipped, so nothing is duplicated.
                  </p>
                  {result.rowErrors.length > 0 && (
                    <ul className="mt-2 space-y-1 text-xs text-guava-yellow">
                      {result.rowErrors.slice(0, 5).map((rowError, index) => (
                        <li key={`${rowError.rowNumber ?? 'row'}-${index}`}>
                          {rowError.rowNumber ? `Row ${rowError.rowNumber}: ` : ''}{rowError.reason}
                        </li>
                      ))}
                    </ul>
                  )}
                  <p className="mt-2 text-xs text-text/80">
                    Upload History has the full rejected-row report, up to the first 50.
                  </p>
                </div>
              )}

              {/* What this did */}
              <div className="bg-sheet border border-border rounded-lg p-3 mb-4">
                <p className="text-muted text-xs font-medium mb-2 uppercase tracking-wide">What this did</p>
                <ul className="space-y-1.5">
                  <li className="flex items-start gap-2 text-muted text-sm">
                    <span className="text-guava-green mt-0.5">•</span>
                    <span>
                      Imported {result.imported.toLocaleString()} transactions
                      {importedDaysCount ? ` covering ${importedDaysCount} day${importedDaysCount === 1 ? '' : 's'}` : ''}
                    </span>
                  </li>
                  {overlapSkipMessage(result.overlap) && (
                    <li className="flex items-start gap-2 text-muted text-sm">
                      <span className="text-guava-green mt-0.5">•</span>
                      <span>{overlapSkipMessage(result.overlap)}</span>
                    </li>
                  )}
                  {actualsWereFilled && (
                    <li className="flex items-start gap-2 text-muted text-sm">
                      <span className="text-guava-red-text mt-0.5">•</span>
                      <span>
                        Filled actuals for past days — see{' '}
                        <Link to="/planning" className="text-guava-red-text underline">
                          Planning - Last week's results
                        </Link>
                      </span>
                    </li>
                  )}
                  <li className="flex items-start gap-2 text-muted text-sm">
                    <span className="text-guava-green mt-0.5">•</span>
                    <span>
                      {result.maintenanceStatus === 'completed'
                        ? 'Refreshed forecast inputs and the next planning week'
                        : 'Queued a durable forecast and actuals refresh'}
                    </span>
                  </li>
                  {itemsNeedingMatch > 0 && (
                    <li className="flex items-start gap-2 text-muted text-sm">
                      <span className="text-guava-yellow mt-0.5">•</span>
                      <span>
                        {itemsNeedingMatch.toLocaleString('en-ZA')} menu item
                        {itemsNeedingMatch === 1 ? '' : 's'} still {itemsNeedingMatch === 1 ? 'needs' : 'need'} matching to your
                        menu —{' '}
                        <Link
                          to="/data-health/menu-items"
                          className="text-guava-red-text underline"
                        >
                          review them
                        </Link>
                      </span>
                    </li>
                  )}
                </ul>
              </div>
            </div>
          </div>
          {/* The owner came for a number. Offering only "upload another
              file" here is the drop-off point of the whole onboarding. */}
          <div className="flex flex-wrap gap-2 mt-2">
            <Button asChild variant="success" size="sm">
              <Link to={forwardTarget.to}>
                {forwardTarget.label}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </Button>
            <Button variant="secondary" size="sm" onClick={reset}>
              Upload another file
            </Button>
          </div>
        </div>
      )}

      {/* Already imported - a no-op, not a failure */}
      {uploadState === 'duplicate' && (
        <div className="bg-surface border border-border rounded-xl p-6" role="status">
          <div className="flex items-start gap-3 mb-4">
            <CheckCircle className="w-5 h-5 text-muted shrink-0 mt-0.5" />
            <div>
              <p className="text-text font-medium mb-3">Already up to date</p>
              <p className="text-muted text-sm">
                Every row in this file was imported previously, so nothing changed.
                Your existing data is untouched.
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={reset}>
            Upload a different file
          </Button>
        </div>
      )}

      {/* Slow but alive - never reported as a failure */}
      {uploadState === 'still_running' && (
        <div className="bg-surface border border-border rounded-xl p-6" role="status">
          <div className="flex items-start gap-3 mb-4">
            <Clock className="w-5 h-5 text-muted shrink-0 mt-0.5" />
            <div>
              <p className="text-text font-medium mb-3">Still importing</p>
              <p className="text-muted text-sm">
                This file is taking longer than usual and the import is still running on our
                side. Do not upload it again — it will finish on its own and appear in Upload
                History below with its final result.
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => { reset(); setHistoryRefreshKey((key) => key + 1) }}>
            Refresh upload history
          </Button>
        </div>
      )}

      {/* Error */}
      {uploadState === 'error' && (
        <div className="bg-danger/10 border border-danger/30 rounded-xl p-6" role="alert">
          <div className="flex items-start gap-3 mb-4">
            <AlertCircle className="w-5 h-5 text-danger shrink-0 mt-0.5" />
            <div>
              <p className="text-text font-medium mb-3">Upload failed</p>
              <p className="text-danger text-sm">{errorMsg}</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={reset}>
            Try again
          </Button>
        </div>
      )}

      {/* Last upload timestamp */}
      {lastUpload && uploadState !== 'uploading' && (
        <div className="flex items-center gap-1.5 text-muted text-xs">
          <Clock className="w-3 h-3" />
          <span>Last upload: {new Date(lastUpload).toLocaleString('en-ZA')}</span>
        </div>
      )}
    </>
  )
}
