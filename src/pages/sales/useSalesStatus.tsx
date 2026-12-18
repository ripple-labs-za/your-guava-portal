import { useState, useRef, useEffect } from 'react'
import { isDuplicateUploadMessage } from '@/components/upload/UploadHistoryCard'
import type { ColumnMapping, ItemsMode, StageUploadResponse } from '@/types/upload'
import api from '@/lib/api'
import { readApiError } from '@/lib/apiErrors'
import { confirmUpload as confirmUploadRequest, type ConfirmUploadResponse } from '@/lib/uploads'
import { useAuth } from '@/hooks/useAuth'
import type { Cafe, TradingHoursEntry } from '@/types'
import { uploadFailureMessage, type ImportResult, type DataStatus, type UploadPhase } from '@/components/upload/uploadProgress'

export function useSalesStatus() {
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

  return {
    isOwner, dataStatus, tradingHours, dataStatusLoading, dataStatusError, isDragging,
    setIsDragging, historyRefreshKey, setHistoryRefreshKey, uploadState, setUploadState,
    uploadPhase, setUploadPhase, progress, setProgress, result, setResult, itemsNeedingMatch,
    errorMsg, setErrorMsg, extraFilesNotice, setExtraFilesNotice, lastUpload, stageResponse,
    setStageResponse, stageErrorMsg, setStageErrorMsg, fileInputRef, uploadAbortRef,
    discardInFlightRef, cancelledRef, phaseTimerRef, wizardOpen, clearPhaseTimer, confirmUpload,
    finishConfirmation, handleUploadFailure, fetchDataStatus,
  } as const
}
