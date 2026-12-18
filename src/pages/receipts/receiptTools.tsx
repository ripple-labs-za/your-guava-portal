import { useEffect, useRef } from 'react'
import type { UploadRowError } from '@/types/upload'

export interface Row {
  _id: string
  date: string
  total: number
  items: { name: string; quantity: number }[]
  receiptId?: string
}

export interface RowsPagination {
  total: number
  page: number
  limit: number
  pages: number
}

export const ROWS_LIMIT = 50

export const FOCUSABLE =
  'a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Escape to dismiss, focus moved into the dialog, Tab kept inside it, and focus
 * returned to the trigger on close. The delete dialog guards the one
 * irreversible action on this page and had none of it: focus stayed on the
 * button behind the overlay and the warning text was never read out.
 */
export function useDialogKeyboard(open: boolean, onClose: () => void) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const restoreRef = useRef<HTMLElement | null>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!open) return
    if (document.activeElement instanceof HTMLElement) restoreRef.current = document.activeElement
    const node = dialogRef.current
    const initial = node?.querySelectorAll<HTMLElement>(FOCUSABLE)
    ;(initial && initial.length > 0 ? initial[0] : node)?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const items = node?.querySelectorAll<HTMLElement>(FOCUSABLE)
      if (!items || items.length === 0) return
      const first = items[0]
      const last = items[items.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      restoreRef.current?.focus()
      restoreRef.current = null
    }
  }, [open])

  return dialogRef
}

export const DEFAULT_ROWS_PAGINATION: RowsPagination = {
  total: 0,
  page: 1,
  limit: ROWS_LIMIT,
  pages: 1,
}

export const extractApiError = (err: unknown, fallback: string) => {
  if (err && typeof err === 'object' && 'response' in err) {
    const msg = (err as { response?: { data?: { message?: string } } }).response?.data?.message
    if (msg) return msg
  }
  return fallback
}

export const normalisePagination = (
  pagination: Partial<RowsPagination> | undefined,
  fallbackPage: number,
  rowCount: number
): RowsPagination => {
  const limit = pagination?.limit || ROWS_LIMIT
  const total = pagination?.total ?? rowCount

  return {
    total,
    page: pagination?.page || fallbackPage,
    limit,
    pages: Math.max(pagination?.pages || Math.ceil(total / limit) || 1, 1),
  }
}

export const formatRawPreview = (raw?: UploadRowError['raw']) => {
  const entries = Object.entries(raw || {})
    .filter(([, value]) => value != null && String(value).trim() !== '')
    .slice(0, 4)

  if (entries.length === 0) return 'No raw values captured'

  return entries
    .map(([key, value]) => `${key}: ${String(value)}`)
    .join(' | ')
}
