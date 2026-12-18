import { useState, useRef, useEffect, type DragEvent, type ChangeEvent } from 'react'
import { Upload, CheckCircle, AlertCircle, Clock, ArrowRight } from '@/components/ui/glyphs'
import { Link } from 'react-router'
import { ColumnMappingWizard } from '@/components/upload/ColumnMappingWizard'
import { UploadHistoryCard, isDuplicateUploadMessage } from '@/components/upload/UploadHistoryCard'
import { SavedMappingCard } from '@/components/upload/SavedMappingCard'
import type { ColumnMapping, ItemsMode, StageUploadResponse } from '@/types/upload'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import api from '@/lib/api'
import { readApiError } from '@/lib/apiErrors'
import { XLS_GUIDANCE, INVALID_TYPE, overlapSkipMessage, savedMappingNotice, mappingAssistNotice } from '@/lib/uploadMessages'
import { confirmUpload as confirmUploadRequest, type ConfirmUploadResponse } from '@/lib/uploads'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'
import { parseDateOnly, toLocalDateOnly } from '@/lib/date'
import type { Cafe, TradingHoursEntry } from '@/types'
import { MAX_UPLOAD_BYTES, MAX_UPLOAD_ROWS, uploadFailureMessage, type ImportResult, type DataStatus, type UploadPhase, ProcessingOverlay } from '@/components/upload/uploadProgress'
import { DataStatusCard } from '@/components/upload/DataStatusCard'

export default function Connect() {
  const { isOwner } = useAuth()
  // ── Data status state ────────────────────────────────────────────
  const [dataStatus, setDataStatus] = useState<DataStatus | null>(null)
  const [tradingHours, setTradingHours] = useState<TradingHoursEntry[]>([])
  const [dataStatusLoading, setDataStatusLoading] = useState(true)
  const [dataStatusError, setDataStatusError] = useState(false)

  // ── CSV Upload state ─────────────────────────────────────────────
  const [isDragging, setIsDragging] = useState(false)
  const [historyRefreshKey, setHistoryRefreshKey] = useState(0)
  const [uploadState, setUploadState] = useState<'idle' | 'uploading' | 'success' | 'error' | 'duplicate' | 'still_running'>('idle')
  const [uploadPhase, setUploadPhase] = useState<UploadPhase>('uploading')
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState<ImportResult | null>(null)
  // Menu items an import created that do not match anything yet. The import is
  // what caused that work, so this is where the owner should hear about it - not
  // by noticing a separate nav entry later.
  const [itemsNeedingMatch, setItemsNeedingMatch] = useState(0)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [extraFilesNotice, setExtraFilesNotice] = useState<string | null>(null)
  const [lastUpload, setLastUpload] = useState<string | null>(null)
  const [stageResponse, setStageResponse] = useState<StageUploadResponse | null>(null)
  const [stageErrorMsg, setStageErrorMsg] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const uploadAbortRef = useRef<AbortController | null>(null)
  const discardInFlightRef = useRef(false)
  const cancelledRef = useRef(false)
  const phaseTimerRef = useRef<number | null>(null)

  const wizardOpen = Boolean(stageResponse)

  const clearPhaseTimer = () => {
    if (phaseTimerRef.current != null) {
      window.clearTimeout(phaseTimerRef.current)
      phaseTimerRef.current = null
    }
  }

  useEffect(() => () => {
    clearPhaseTimer()
    uploadAbortRef.current?.abort()
  }, [])

  const confirmUpload = (
    uploadId: string,
    columnMapping: ColumnMapping,
    itemsMode: ItemsMode
  ): Promise<ConfirmUploadResponse> =>
    confirmUploadRequest(uploadId, columnMapping, itemsMode, {
      onPartialImport: (failed, total) =>
        window.confirm(
          `${failed ?? 'Many'} of ${total ?? 'the'} rows could not be imported. ` +
          'Import only the valid rows anyway? You can review the rejected-row report afterward.'
        ),
    })

  const finishConfirmation = (confirmed: ConfirmUploadResponse) => {
    // Best-effort: a failure here must not spoil a successful import, so the
    // count simply stays at zero and the line is not shown.
    // Only the count is read; the list is paged since BE-03-T14, so ask for the smallest page. needsReview counts
    // active items, the same number Menu Items shows (counts.needs_review includes deactivated ones).
    api.get<{ meta?: { needsReview?: number } }>('/items', { params: { limit: 1 } })
      .then(({ data }) => setItemsNeedingMatch(data.meta?.needsReview ?? 0))
      .catch(() => setItemsNeedingMatch(0))
    setResult({
      imported: confirmed.stats.imported,
      skipped: confirmed.stats.skipped,
      errors: confirmed.stats.errors,
      total: confirmed.stats.totalRows,
      firstDate: confirmed.dateRange?.firstDateKey ?? confirmed.dateRange?.firstDate ?? '',
      lastDate: confirmed.dateRange?.lastDateKey ?? confirmed.dateRange?.lastDate ?? '',
      rowErrors: confirmed.rowErrors || [],
      maintenanceStatus: confirmed.maintenance?.status,
      overlap: confirmed.overlap,
      replayed: confirmed.replayed,
    })
    setUploadState('success')
    setHistoryRefreshKey((key) => key + 1)
    setLastUpload(new Date().toISOString())
  }

  const handleUploadFailure = (err: unknown) => {
    clearPhaseTimer()
    if (cancelledRef.current) {
      cancelledRef.current = false
      return
    }
    if ((err as { uploadStillRunning?: boolean })?.uploadStillRunning) {
      setUploadState('still_running')
      setHistoryRefreshKey((key) => key + 1)
      return
    }
    const msg = uploadFailureMessage(err)
    setErrorMsg(msg)
    // Re-importing a file you already uploaded is normal housekeeping, not a
    // failure. The rows were skipped because they are already safely stored.
    // The code decides (BE-13-T02); the wording check stays for upload records
    // stored before the code existed, which carry only their message.
    const noNewRows = readApiError(err).code === 'UPLOAD_NO_NEW_ROWS' || isDuplicateUploadMessage(msg)
    setUploadState(noNewRows ? 'duplicate' : 'error')
  }

  // ── Fetch data status ────────────────────────────────────────────
  const fetchDataStatus = async (signal?: AbortSignal) => {
    try {
      setDataStatusLoading(true)
      setDataStatusError(false)
      const [{ data }, cafeResponse] = await Promise.all([
        api.get<{ success: boolean; data: DataStatus }>('/transactions/status', { signal }),
        api.get<{ cafe: Cafe }>('/cafe/me', { signal }).catch(() => null),
      ])
      const cafe = cafeResponse?.data?.cafe
      setTradingHours(cafe?.tradingHoursSaved === false ? [] : cafe?.tradingHours || [])
      setDataStatus(data.data)
    } catch {
      if (!signal?.aborted) {
        setDataStatus(null)
        setDataStatusError(true)
      }
    } finally {
      if (!signal?.aborted) setDataStatusLoading(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    fetchDataStatus(controller.signal)
    return () => controller.abort()
  }, [historyRefreshKey])

  // ── CSV Upload handlers ──────────────────────────────────────────
  const handleFile = async (file: File) => {
    const validTypes = [
      'text/csv',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ]
    const lowerName = file.name.toLowerCase()
    const validExt = lowerName.endsWith('.csv') || lowerName.endsWith('.xlsx')

    if (!validTypes.includes(file.type) && !validExt) {
      setErrorMsg(
        lowerName.endsWith('.xls') ? XLS_GUIDANCE : INVALID_TYPE
      )
      setUploadState('error')
      return
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      setErrorMsg(
        'File is too large. Please upload a file under 10 MB. Export a shorter date range, or split the file by month — rows you have already imported are skipped automatically, so uploading month by month is safe.'
      )
      setUploadState('error')
      return
    }

    const controller = new AbortController()
    uploadAbortRef.current = controller
    cancelledRef.current = false

    setUploadState('uploading')
    setUploadPhase('uploading')
    setProgress(0)
    setErrorMsg(null)
    setResult(null)
    setStageErrorMsg(null)

    const formData = new FormData()
    formData.append('file', file)

    try {
      const { data } = await api.post<StageUploadResponse>('/transactions/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120_000,
        signal: controller.signal,
        onUploadProgress: (e) => {
          if (e.total) setProgress(Math.min(35, Math.round((e.loaded / e.total) * 35)))
        },
      })
      if (data.needsConfirmation) {
        setStageResponse(data)
        setStageErrorMsg(null)
        setUploadState('idle')
      } else {
        // Auto-confirm any POS file with a complete preset or saved mapping.
        setUploadPhase('importing')
        setProgress(55)
        clearPhaseTimer()
        phaseTimerRef.current = window.setTimeout(() => {
          setUploadPhase('validating')
          setProgress(75)
        }, 600)
        const confirmed = await confirmUpload(
          data.uploadId,
          data.columnMapping,
          data.itemsMode
        )
        clearPhaseTimer()
        setUploadPhase('forecasting')
        setProgress(95)
        finishConfirmation(confirmed)
      }
    } catch (err: unknown) {
      handleUploadFailure(err)
    } finally {
      uploadAbortRef.current = null
    }
  }

  const cancelUpload = () => {
    cancelledRef.current = true
    uploadAbortRef.current?.abort()
    uploadAbortRef.current = null
    clearPhaseTimer()
    reset()
  }

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setIsDragging(false)
    const files = Array.from(e.dataTransfer.files || [])
    if (files.length === 0) return
    const [first, ...rest] = files
    // Dropping a folder of monthly exports is the natural first-run gesture, and
    // the extra files used to be discarded in silence.
    setExtraFilesNotice(
      rest.length > 0
        ? `Only ${first.name} is being imported. Your Guava imports one file at a time — drop the other ${rest.length} file${rest.length === 1 ? '' : 's'} one after another.`
        : null
    )
    handleFile(first)
  }

  const onFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    setExtraFilesNotice(null)
    if (file) handleFile(file)
    e.target.value = ''
  }

  const reset = () => {
    setUploadState('idle')
    setResult(null)
    setErrorMsg(null)
    setStageErrorMsg(null)
    setExtraFilesNotice(null)
    setProgress(0)
    setUploadPhase('uploading')
  }

  const openFilePicker = () => {
    fileInputRef.current?.click()
  }

  // Detect whether any of the uploaded date range is in the past
  const actualsWereFilled = result?.firstDate
    ? parseDateOnly(result.firstDate) < parseDateOnly(toLocalDateOnly(new Date()))
    : false

  // An import that ends before today has nothing to say about today, so send the
  // owner to the week plan instead.
  const importIsHistorical = result?.lastDate
    ? parseDateOnly(result.lastDate) < parseDateOnly(toLocalDateOnly(new Date()))
    : false
  const forwardTarget = importIsHistorical
    ? { to: '/planning', label: 'See your forecast plan' }
    : { to: '/today', label: "See today's forecast" }

  const importedDaysCount =
    result?.firstDate && result?.lastDate
      ? Math.max(
          1,
          Math.round(
            (parseDateOnly(result.lastDate).getTime() - parseDateOnly(result.firstDate).getTime()) /
              86400000
          ) + 1
        )
      : null

  return (
    <AppLayout title="Data Health">
      <div className="space-y-6">
        {/* Hidden file input (shared between Data Status card CTA and Upload card) */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx"
          className="hidden"
          onChange={onFileChange}
        />

        {/* ── Data Status Card ──────────────────────────────────────────── */}
        <DataStatusCard
          status={dataStatus}
          tradingHours={tradingHours}
          loading={dataStatusLoading}
          error={dataStatusError}
          uploadDisabled={wizardOpen}
          onRetry={() => fetchDataStatus()}
          onUploadClick={openFilePicker}
        />

        {/* ── Upload Card ───────────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Upload className="w-4 h-4 text-guava-red-text" />
              <CardTitle>Upload Sales Data</CardTitle>
            </div>
            <CardDescription>
              For unfamiliar formats,
              a new AI mapping uses 10 Guava Credits.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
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
          </CardContent>
        </Card>

        <UploadHistoryCard refreshKey={historyRefreshKey} canRemove={isOwner} />
        <SavedMappingCard refreshKey={historyRefreshKey} canClear={isOwner} />
      </div>

      {stageResponse && (
        <ColumnMappingWizard
          // Identity per staged upload. Without it a second staged file
          // rendered the new headers over the first file's retained mapping.
          key={stageResponse.uploadId}
          open
          headers={stageResponse.headers}
          preview={stageResponse.preview}
          initialMapping={stageResponse.columnMapping}
          initialItemsMode={stageResponse.itemsMode}
          errorMessage={stageErrorMsg}
          assistiveNotice={
            [savedMappingNotice(stageResponse.savedMapping), mappingAssistNotice(stageResponse)].filter(Boolean).join(' ') || null
          }
          onCancel={async () => {
            if (discardInFlightRef.current) return
            const proceed = window.confirm(
              isOwner
                ? 'Discard this file? It will not be imported, and the copy we staged is thrown away. You can upload the same file again at any time.'
                : 'Close mapping? This file will stay in Upload History so you can finish it later. Only the owner can remove it.'
            )
            if (!proceed) return
            setStageErrorMsg(null)
            discardInFlightRef.current = true
            try {
              if (isOwner) await api.delete(`/uploads/${stageResponse.uploadId}`, { params: { stagedOnly: true } })
              setStageResponse(null)
              setHistoryRefreshKey((key) => key + 1)
            } catch (error) {
              setStageErrorMsg(readApiError(error).message || 'Could not discard this file. Try again.')
            } finally {
              discardInFlightRef.current = false
            }
          }}
          onConfirm={async (mapping: ColumnMapping, itemsMode: ItemsMode) => {
            if (discardInFlightRef.current) return
            try {
              setUploadState('uploading')
              setUploadPhase('importing')
              setProgress(55)
              setStageErrorMsg(null)
              clearPhaseTimer()
              phaseTimerRef.current = window.setTimeout(() => {
                setUploadPhase('validating')
                setProgress(75)
              }, 600)
              const confirmed = await confirmUpload(
                stageResponse.uploadId,
                mapping,
                itemsMode
              )
              clearPhaseTimer()
              setUploadPhase('forecasting')
              setProgress(95)
              finishConfirmation(confirmed)
              setStageResponse(null)
              setStageErrorMsg(null)
            } catch (err: unknown) {
              clearPhaseTimer()
              if ((err as { uploadStillRunning?: boolean })?.uploadStillRunning) {
                setStageResponse(null)
                setUploadState('still_running')
                setHistoryRefreshKey((key) => key + 1)
                return
              }
              const msg = uploadFailureMessage(err)
              setErrorMsg(msg)
              setStageErrorMsg(msg)
              setUploadState('error')
            }
          }}
        />
      )}
      {uploadState === 'uploading' && (
        <ProcessingOverlay
          phase={uploadPhase}
          progress={progress}
          // Cancelling is only honest before the commit POST is in flight;
          // after that the server may already be writing rows.
          onCancel={uploadPhase === 'uploading' ? cancelUpload : undefined}
        />
      )}
    </AppLayout>
  )
}
