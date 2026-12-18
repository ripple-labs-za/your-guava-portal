import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import { readmissionOutcome } from '@/lib/uploadMessages'
import api from '@/lib/api'
import { readApiError } from '@/lib/apiErrors'
import { confirmationKeyFor, severePartialImportDetails } from '@/lib/uploads'
import type { Upload, ColumnMapping, ItemsMode, UploadOverlap, DeleteUploadResponse } from '@/types/upload'
import { type Row, type RowsPagination, ROWS_LIMIT, useDialogKeyboard, DEFAULT_ROWS_PAGINATION, extractApiError, normalisePagination } from '@/pages/receipts/receiptTools'

export function useReceipt() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [upload, setUpload] = useState<Upload | null>(null)
  const [downloadUrl, setDownloadUrl] = useState<string>('')
  const [rows, setRows] = useState<Row[]>([])
  const [rowsPagination, setRowsPagination] = useState<RowsPagination>(DEFAULT_ROWS_PAGINATION)
  const [tab, setTab] = useState<'rows' | 'file'>('rows')
  const [loading, setLoading] = useState(true)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [detailRetryable, setDetailRetryable] = useState(true)
  const [detailReloadToken, setDetailReloadToken] = useState(0)
  const [rowsLoading, setRowsLoading] = useState(false)
  const [rowsError, setRowsError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  // Uploads sharing this one's days, named in the delete dialog; and what the delete re-imported (BE-03-T02).
  const [overlaps, setOverlaps] = useState<UploadOverlap[]>([])
  const [overlapsMore, setOverlapsMore] = useState(0)
  const [deleteOutcome, setDeleteOutcome] = useState<string | null>(null)
  const [remapOutcome, setRemapOutcome] = useState<string | null>(null)
  // Each dialog opening numbers its overlaps request; a late answer to an earlier opening is ignored.
  const overlapsRequestRef = useRef(0)
  const [remapping, setRemapping] = useState(false)
  const [showRemapConfirm, setShowRemapConfirm] = useState(false)
  const [remapError, setRemapError] = useState<string | null>(null)
  const [completing, setCompleting] = useState(false)
  const [completeError, setCompleteError] = useState<string | null>(null)
  const [alreadyImported, setAlreadyImported] = useState(false)

  const deleteDialogRef = useDialogKeyboard(showDeleteConfirm, () => {
    if (!deleting) setShowDeleteConfirm(false)
  })
  const remapDialogRef = useDialogKeyboard(showRemapConfirm, () => setShowRemapConfirm(false))

  const saveRemapping = async (
    mapping: ColumnMapping,
    itemsMode: ItemsMode,
    allowPartialImport = false
  ): Promise<Partial<DeleteUploadResponse> | undefined> => {
    try {
      const response = await api.patch<Partial<DeleteUploadResponse>>(`/uploads/${id}/mapping`, {
        columnMapping: mapping,
        itemsMode,
        allowPartialImport,
      }, {
        // One key per re-import intent, held across the partial-import retry below,
        // so the second call is recognised as the same request rather than a new one.
        headers: { 'Idempotency-Key': confirmationKeyFor(`remap:${id}`) },
      })
      return response.data
    } catch (err: unknown) {
      const details = severePartialImportDetails(err)
      if (details && !allowPartialImport) {
        const proceed = window.confirm(
          `${details.errors ?? 'Many'} of ${details.totalRows ?? 'the'} rows could not be imported. ` +
          'Import only the valid rows anyway? You can review the rejected-row report afterward.'
        )
        if (proceed) {
          return saveRemapping(mapping, itemsMode, true)
        }
      }
      throw err
    }
  }

  const setRowsFromResponse = (
    data: { transactions: Row[]; pagination?: Partial<RowsPagination> },
    page: number
  ) => {
    setRows(data.transactions)
    setRowsPagination(normalisePagination(data.pagination, page, data.transactions.length))
  }

  const loadRowsPage = async (page: number) => {
    if (!id) return

    setRowsLoading(true)
    setRowsError(null)
    try {
      const rowsRes = await api.get<{ transactions: Row[]; pagination?: RowsPagination }>(`/uploads/${id}/rows`, {
        params: { page, limit: ROWS_LIMIT },
      })
      setRowsFromResponse(rowsRes.data, page)
    } catch (err: unknown) {
      setRowsError(extractApiError(err, 'Transactions could not be loaded.'))
    } finally {
      setRowsLoading(false)
    }
  }

  useEffect(() => {
    if (!id) return
    let cancelled = false
    const controller = new AbortController()

    const loadUpload = async () => {
      setLoading(true)
      setRowsLoading(true)
      setDetailError(null)
      setDetailRetryable(true)
      setRowsError(null)

      const [detailResult, rowsResult] = await Promise.allSettled([
          api.get<{ upload: Upload; downloadUrl: string }>(`/uploads/${id}`, { signal: controller.signal }),
          api.get<{ transactions: Row[]; pagination?: RowsPagination }>(`/uploads/${id}/rows`, {
            params: { page: 1, limit: ROWS_LIMIT },
            signal: controller.signal,
          }),
        ])

      if (cancelled) return
      if (detailResult.status === 'fulfilled') {
        setUpload(detailResult.value.data.upload)
        const url = detailResult.value.data.downloadUrl
        // A local API may be behind the Vite proxy. Keep the signed path and query unchanged.
        setDownloadUrl(import.meta.env.DEV && import.meta.env.VITE_API_URL === '/api' && url && /^http:\/\/localhost:\d+\/api\/uploads\/local-download\?/.test(url)
          ? url.slice(url.indexOf('/api/')) : url)
      } else {
        setUpload(null)
        setDownloadUrl('')
        const status = readApiError(detailResult.reason).status
        setDetailRetryable(status !== 400 && status !== 404)
        setDetailError(status === 400
          ? 'This upload address is invalid. Open Data Health to choose an upload from your history.'
          : status === 404
            ? 'This upload could not be found. It may have been removed. Open Data Health to choose another upload.'
            : extractApiError(detailResult.reason, 'Upload details could not be loaded.'))
      }
      if (rowsResult.status === 'fulfilled') {
        setRowsFromResponse(rowsResult.value.data, 1)
      } else {
        setRowsError(extractApiError(rowsResult.reason, 'Transactions could not be loaded.'))
      }
      setLoading(false)
      setRowsLoading(false)
    }

    loadUpload()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [id, detailReloadToken])

  const handleDelete = async () => {
    setDeleting(true)
    setDeleteError(null)
    try {
      const response = await api.delete(`/uploads/${id}`)
      const outcome = readmissionOutcome(response?.data as Partial<DeleteUploadResponse> | undefined)
      if (outcome) {
        // Say what came back from the overlapping uploads before leaving the page.
        setDeleteOutcome(outcome)
        setDeleting(false)
        return
      }
      navigate('/data-health')
    } catch (err: unknown) {
      setDeleteError(extractApiError(err, 'Delete failed.'))
      setDeleting(false)
    }
  }

  return {
    id, navigate, user, upload, downloadUrl, rows, rowsPagination, tab, setTab, loading,
    detailError, detailRetryable, setDetailReloadToken, rowsLoading, rowsError, deleting,
    showDeleteConfirm, setShowDeleteConfirm, deleteError, setDeleteError, overlaps, setOverlaps,
    overlapsMore, setOverlapsMore, deleteOutcome, setDeleteOutcome, remapOutcome,
    setRemapOutcome, overlapsRequestRef, remapping, setRemapping, showRemapConfirm,
    setShowRemapConfirm, remapError, setRemapError, completing, setCompleting, completeError,
    setCompleteError, alreadyImported, setAlreadyImported, deleteDialogRef, remapDialogRef,
    saveRemapping, loadRowsPage, handleDelete,
  } as const
}
