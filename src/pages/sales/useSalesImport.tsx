import { reviewMessage } from '@/lib/uploads'
import { useState, type DragEvent, type ChangeEvent } from 'react'
import type { StageUploadResponse } from '@/types/upload'
import api from '@/lib/api'
import { MAPPING_CREDITS, XLS_GUIDANCE, INVALID_TYPE } from '@/lib/uploadMessages'
import { parseDateOnly, toLocalDateOnly } from '@/lib/date'
import { MAX_UPLOAD_BYTES } from '@/components/upload/uploadProgress'
import { useSalesStatus } from '@/pages/sales/useSalesStatus'

export function useSalesImport() {
  const state = useSalesStatus()
  const [retryFile, setRetryFile] = useState<File | null>(null)
  const [allowMapping, setAllowMapping] = useState(false)
  const {
    setIsDragging, setUploadState, setUploadPhase, setProgress, result, setResult, setErrorMsg,
    setExtraFilesNotice, setStageResponse, setStageErrorMsg, fileInputRef, uploadAbortRef,
    cancelledRef, phaseTimerRef, clearPhaseTimer, confirmUpload, finishConfirmation,
    handleUploadFailure,
  } = state
  const handleFile = async (file: File) => {
    setRetryFile(null)
    setAllowMapping(false)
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

    let staged: StageUploadResponse | undefined
    const formData = new FormData()
    formData.append('file', file)
    if (allowMapping) formData.append('mappingCreditLimit', String(MAPPING_CREDITS))

    try {
      const { data } = await api.post<StageUploadResponse>('/transactions/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120_000,
        signal: controller.signal,
        onUploadProgress: (e) => {
          if (e.total) setProgress(Math.min(35, Math.round((e.loaded / e.total) * 35)))
        },
      })
      staged = data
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
      const review = reviewMessage(err)
      if (review && staged) {
        clearPhaseTimer()
        setStageResponse(staged)
        setStageErrorMsg(review)
        setUploadState('idle')
        return
      }
      // A failed confirmation may already have committed. Only retry a
      // staging request, with the per-file AI opt-in cleared.
      const status = (err as { response?: { status?: number } })?.response?.status
      if (!staged && !controller.signal.aborted && (!status || status >= 500 || status === 408)) {
        setRetryFile(file)
      }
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
    setRetryFile(null)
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

  return {
    ...state, retry: retryFile ? () => handleFile(retryFile) : null, allowMapping, setAllowMapping, cancelUpload, onDrop, onFileChange, reset, openFilePicker, actualsWereFilled,
    forwardTarget, importedDaysCount,
  } as const
}
