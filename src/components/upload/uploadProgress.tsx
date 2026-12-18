import { useRef, useEffect } from 'react'
import { CheckCircle, LoaderCircle } from '@/components/ui/glyphs'
import type { UploadRowError } from '@/types/upload'
import { Button } from '@/components/ui/button'
import { isSessionRejection } from '@/lib/api'
import { API_ERROR_COPY, describeApiError, readApiError, waitSeconds } from '@/lib/apiErrors'
import { type ConfirmUploadResponse } from '@/lib/uploads'
import { cn } from '@/lib/utils'

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
export const MAX_UPLOAD_ROWS = 10_000

function extractErrorMsg(err: unknown, fallback: string): string {
  if (err && typeof err === 'object' && 'response' in err) {
    const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message
    if (msg) return msg
  }
  return fallback
}

// The safe date span depends on sales volume. Keep the server's row cap and
// ask for smaller exports without promising that a fixed number of months fits.
function friendlyUploadError(message: string): string {
  if (/row limit/i.test(message)) {
    return `${message}. Export in shorter date ranges so each file stays within this row limit, and upload the files one after another. Rows you have already imported are skipped automatically.`
  }
  return message
}

function serverReference(err: unknown): string | null {
  if (!err || typeof err !== 'object' || !('response' in err)) return null
  const response = (err as { response?: { status?: number; data?: { requestId?: unknown } } }).response
  const requestId = response?.data?.requestId
  return typeof response?.status === 'number' && response.status >= 500 && typeof requestId === 'string' && requestId
    ? requestId
    : null
}

export function uploadFailureMessage(err: unknown): string {
  // The code first (BE-13-T02): it says which failure this is whatever the wording, and a 429 says how long to wait.
  const info = readApiError(err)
  if (info.code && API_ERROR_COPY[info.code]) {
    const text = describeApiError(info).body
    const wait = waitSeconds(info)
    return wait ? `${text} Try again in ${wait} seconds.` : text
  }
  const serverMessage = extractErrorMsg(err, '')
  if (serverMessage) {
    const reference = serverReference(err)
    const friendly = friendlyUploadError(serverMessage)
    return reference ? `${friendly} Reference: ${reference}` : friendly
  }
  if (isSessionRejection(err)) return 'Your sign-in has expired. Sign in again, then upload the file.'
  return 'We could not reach Your Guava to finish this upload. Your existing data is unchanged — check your connection and try again.'
}

export interface ImportResult {
  imported: number
  skipped: number
  errors: number
  total: number
  firstDate: string
  lastDate: string
  rowErrors: UploadRowError[]
  maintenanceStatus?: 'not_started' | 'queued' | 'running' | 'completed' | 'partial_failure'
  overlap?: ConfirmUploadResponse['overlap']
  replayed?: boolean
}


export interface DataStatus {
  latestDataDate: string | null
  earliestDataDate: string | null
  daysSinceLatest: number | null
  totalTransactions: number
  coverage30d: { date: string; count: number }[]
}

export type UploadPhase = 'uploading' | 'importing' | 'validating' | 'forecasting'

const uploadPhaseText: Record<UploadPhase, { title: string; detail: string; progress: number }> = {
  uploading: {
    title: 'Uploading file',
    detail: 'Sending your spreadsheet to Your Guava.',
    progress: 20,
  },
  importing: {
    title: 'Importing transactions',
    detail: 'Reading rows, skipping declined payments, and checking for duplicates.',
    progress: 55,
  },
  validating: {
    title: 'Validating menu items',
    detail: 'Matching POS item names and prices to your Menu Items.',
    progress: 75,
  },
  forecasting: {
    title: 'Refreshing forecasts',
    detail: 'Updating actuals and regenerating the next 7 days.',
    progress: 92,
  },
}

export function ProcessingOverlay({
  phase,
  progress,
  onCancel,
}: {
  phase: UploadPhase
  progress: number
  onCancel?: () => void
}) {
  const current = uploadPhaseText[phase]
  const pct = Math.max(current.progress, progress)
  const steps: UploadPhase[] = ['uploading', 'importing', 'validating', 'forecasting']
  const activeIndex = steps.indexOf(phase)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    panelRef.current?.focus()
  }, [])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-dim px-4 backdrop-blur-sm">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="import-progress-title"
        tabIndex={-1}
        className="w-full max-w-lg rounded-xl border border-border bg-surface p-6"
      >
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center">
            <LoaderCircle className="h-5 w-5 animate-spin text-guava-red-text" />
          </div>
          <div className="min-w-0 flex-1" aria-live="polite">
            <p id="import-progress-title" className="font-semibold text-text">{current.title}</p>
            <p className="mt-1 text-sm text-muted">{current.detail}</p>
          </div>
          <span className="text-xs font-semibold text-muted">{pct}%</span>
        </div>

        <div
          role="progressbar"
          aria-label="Import progress"
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="mt-5 h-2 overflow-hidden rounded-full bg-border"
        >
          <div className="h-full rounded-full bg-guava-red transition-all duration-300" style={{ width: `${pct}%` }} />
        </div>

        <div className="mt-5 space-y-2">
          {steps.map((step, index) => {
            const done = index < activeIndex
            const active = index === activeIndex
            return (
              <div key={step} className="flex items-center gap-2 text-sm">
                {done ? (
                  <CheckCircle className="h-4 w-4 text-guava-green" />
                ) : active ? (
                  <LoaderCircle className="h-4 w-4 animate-spin text-guava-red-text" />
                ) : (
                  <span className="h-4 w-4 rounded-full border border-border" />
                )}
                <span className={cn(done || active ? 'text-text' : 'text-muted')}>
                  {uploadPhaseText[step].title}
                </span>
              </div>
            )
          })}
        </div>

        <p className="mt-5 text-xs text-muted">
          Large spreadsheets can take a little while. Keep this tab open until the import finishes.
        </p>

        {onCancel ? (
          <div className="mt-4 flex justify-end">
            <Button variant="outline" size="sm" onClick={onCancel}>
              Cancel upload
            </Button>
          </div>
        ) : (
          <p className="mt-2 text-xs text-muted">
            Your rows are being written now, so this step cannot be cancelled. If the tab closes the
            import carries on and the result appears in Upload History.
          </p>
        )}
      </div>
    </div>
  )
}

// Build an array of 30 dates: [today-29, ..., today] as YYYY-MM-DD strings
/**
 * The last 30 *completed* trading days, ending yesterday.
 *
 * Today used to be in this window, so a cafe that had not yet made a sale was
 * told "1 of the last 30 days have no data" at nine in the morning - a gap it
 * could do nothing about and had not actually left. Today is rendered
 * separately, labelled, and never counted as missing.
 */
