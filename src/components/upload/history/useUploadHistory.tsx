import { useEffect, useRef, useState } from 'react'
import api from '@/lib/api'
import type { UploadListItem } from '@/types/upload'
import { PAGE_SIZE, type UploadsPagination } from '@/components/upload/history/uploadLabels'

export interface UploadHistoryCardProps {
  refreshKey?: number
  /**
   * Whether the viewer may remove an upload. Passed in rather than read from
   * auth context: this card is rendered standalone in its own tests, and
   * reaching for a provider here made seven of them fail for a reason that had
   * nothing to do with what they were asserting. DELETE /uploads/:id is
   * ownerOnly, so the control is absent for anyone else rather than present
   * and then refused.
   */
  canRemove?: boolean
}
export function useUploadHistory({ refreshKey = 0, canRemove = false }: UploadHistoryCardProps) {
  const [uploads, setUploads] = useState<UploadListItem[]>([])
  const [pagination, setPagination] = useState<UploadsPagination | null>(null)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [retryKey, setRetryKey] = useState(0)
  // Only an upload that imported nothing is offered here. A completed import is
  // deleted from its detail page, where the row count and date range are in view -
  // the consequence is bigger and the owner should see what they are removing.
  const [pendingDelete, setPendingDelete] = useState<UploadListItem | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const deleteDialogRef = useRef<HTMLDivElement>(null)
  const deletingRef = useRef(deleting)
  deletingRef.current = deleting

  useEffect(() => {
    if (!pendingDelete) return
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const dialog = deleteDialogRef.current
    dialog?.querySelector<HTMLButtonElement>('button')?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (!deletingRef.current) setPendingDelete(null)
      }
      if (event.key !== 'Tab' || !dialog) return
      const buttons = dialog.querySelectorAll<HTMLButtonElement>('button:not([disabled])')
      const first = buttons[0]
      const last = buttons[buttons.length - 1]
      if (!first) {
        event.preventDefault()
        dialog.focus()
      } else if (!dialog.contains(document.activeElement) || document.activeElement === dialog ||
        (event.shiftKey ? document.activeElement === first : document.activeElement === last)) {
        event.preventDefault()
        const target = event.shiftKey ? last : first
        target.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      if (opener?.isConnected) opener.focus()
    }
  }, [pendingDelete])

  useEffect(() => {
    // Both actions are disabled during removal; keep focus in the modal.
    if (deleting) deleteDialogRef.current?.focus()
  }, [deleting])

  const confirmDelete = async () => {
    if (!pendingDelete) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await api.delete(`/uploads/${pendingDelete._id}`)
      setPendingDelete(null)
      setRetryKey((key) => key + 1)
    } catch (err: unknown) {
      const message = err && typeof err === 'object' && 'response' in err
        ? (err as { response?: { data?: { message?: string } } }).response?.data?.message
        : undefined
      setDeleteError(message || 'Could not remove this upload. Try again.')
    } finally {
      setDeleting(false)
    }
  }

  // A fresh import belongs at the top of the newest page.
  useEffect(() => { setPage(1) }, [refreshKey])

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    setLoading(true)
    setError(false)
    api.get<{ success: boolean; uploads: UploadListItem[]; pagination?: UploadsPagination }>('/uploads', {
      signal: controller.signal,
      params: { page, limit: PAGE_SIZE },
    })
      .then(({ data }) => {
        if (!active) return
        setUploads(data.uploads)
        setPagination(data.pagination || null)
      })
      .catch(() => { if (active && !controller.signal.aborted) setError(true) })
      .finally(() => { if (active) setLoading(false) })
    return () => {
      active = false
      controller.abort()
    }
  }, [refreshKey, retryKey, page])

  const total = pagination?.total ?? uploads.length
  const limit = pagination?.limit ?? PAGE_SIZE
  const currentPage = pagination?.page ?? page
  const pages = Math.max(pagination?.pages ?? 1, 1)
  const rowStart = total === 0 ? 0 : (currentPage - 1) * limit + 1
  const rowEnd = Math.min(currentPage * limit, total)

  return {
    canRemove, uploads, setPage, loading, error, setRetryKey, pendingDelete, setPendingDelete,
    deleting, deleteError, setDeleteError, deleteDialogRef, confirmDelete, total, currentPage,
    pages, rowStart, rowEnd,
  } as const
}
