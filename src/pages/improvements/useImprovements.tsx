import { useState, useEffect, useCallback, useRef } from 'react'
import { useLocation } from 'react-router'
import { useAuth } from '@/hooks/useAuth'
import api from '@/lib/api'
import { readImprovementDraft, removeImprovementDraft } from '@/lib/improvementDraft'
import type { Improvement, ImprovementStatus, ImprovementStatusCounts } from '@/types'
import { PAGE_SIZE } from '@/pages/improvements/ticketLabels'
import { type LogFormValues } from '@/pages/improvements/LogForm'

// ── Page ─────────────────────────────────────────────────────────────────────

export const EMPTY_COUNTS: ImprovementStatusCounts = {
  all: 0,
  open: 0,
  planned: 0,
  in_progress: 0,
  done: 0,
  declined: 0,
}

export type ToastState = { type: 'success' | 'error'; message: string } | null

export interface ListResponse {
  improvements: Improvement[]
  counts: ImprovementStatusCounts
  pagination?: { total: number; page: number; limit: number; pages: number }
}
export function useImprovements() {
  const { isOwner, user } = useAuth()
  const draftScope = user?.id && user.orgId && user.activeCafeId
    ? { userId: user.id, orgId: user.orgId, cafeId: user.activeCafeId } : null
  const location = useLocation()
  const [tickets, setTickets] = useState<Improvement[]>([])
  const [counts, setCounts] = useState<ImprovementStatusCounts>(EMPTY_COUNTS)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [filter, setFilter] = useState<'all' | ImprovementStatus>('all')
  const [showForm, setShowForm] = useState(() => Boolean(readImprovementDraft(draftScope)))
  const headerLogRef = useRef<HTMLButtonElement>(null)
  const restoreFormFocusRef = useRef(false)
  const [toast, setToast] = useState<ToastState>(null)
  const toastTimerRef = useRef<number | null>(null)

  useEffect(() => {
    if (showForm || !restoreFormFocusRef.current) return
    restoreFormFocusRef.current = false
    headerLogRef.current?.focus()
  }, [showForm])

  // Auth bootstrap is asynchronous. Recover only the current identity's draft
  // once it is known; keying the form also prevents cafe/user state reuse.
  useEffect(() => {
    setShowForm(Boolean(readImprovementDraft(draftScope)))
  }, [user?.id, user?.orgId, user?.activeCafeId])

  const showToast = useCallback((type: 'success' | 'error', message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    setToast({ type, message })
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null)
      toastTimerRef.current = null
    }, 4000)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current)
      }
    }
  }, [])

  // Fetch a page of tickets. `append` adds to the list (Load more); `silent`
  // refreshes in place without flashing skeletons (status change / delete).
  const load = useCallback(
    async (
      status: 'all' | ImprovementStatus,
      pageNum = 1,
      { append = false, silent = false }: { append?: boolean; silent?: boolean } = {}
    ): Promise<boolean> => {
      if (append) setLoadingMore(true)
      else if (!silent) setLoading(true)
      try {
        const params: Record<string, string | number> = { page: pageNum, limit: PAGE_SIZE }
        if (status !== 'all') params.status = status
        const { data } = await api.get<ListResponse>('/improvements', { params })
        const next = data.improvements ?? []
        setTickets((prev) => (append ? [...prev, ...next] : next))
        if (data.counts) setCounts({ ...EMPTY_COUNTS, ...data.counts })
        setTotal(data.pagination?.total ?? next.length)
        setPage(pageNum)
        setLoadError(false)
        return true
      } catch {
        setLoadError(true)
        showToast('error', 'Could not load improvements. Please try again.')
        return false
      } finally {
        setLoadingMore(false)
        setLoading(false)
      }
    },
    [showToast]
  )

  useEffect(() => {
    load(filter, 1)
  }, [filter, load])

  async function handleLog(values: LogFormValues) {
    const { data } = await api.post<{ improvement: Improvement }>('/improvements', {
      ...values,
      desiredOutcome: values.desiredOutcome || undefined,
      pageUrl: `${location.pathname}${location.search}`,
    })
    removeImprovementDraft(draftScope)
    setShowForm(false)
    showToast('success', `Logged as #${data.improvement.ticketNumber} — thank you!`)
    // Surface the new ticket: jump to 'all' (effect reloads) or refetch in place.
    if (filter === 'all') await load('all', 1, { silent: true })
    else setFilter('all')
  }

  // Both of these used to finish with `load(filter, 1)`, which replaces the
  // whole list and resets `page` to 1. An owner who had clicked "Load more"
  // three times to reach 200 tickets lost the lot on every single status
  // change, so triaging a backlog meant re-paging after each click. Patching
  // the affected row in place keeps the accumulated list intact.
  const adjustCounts = (from: ImprovementStatus, to: ImprovementStatus | null) =>
    setCounts((prev) => {
      const next = { ...prev, [from]: Math.max(0, (prev[from] ?? 0) - 1) }
      if (to) next[to] = (prev[to] ?? 0) + 1
      else next.all = Math.max(0, prev.all - 1)
      return next
    })

  async function handleStatusChange(id: string, status: ImprovementStatus) {
    const current = tickets.find((ticket) => ticket._id === id)
    if (!current || current.status === status) return
    try {
      await api.patch(`/improvements/${id}/status`, { status })
      const leavesFilter = filter !== 'all' && status !== filter
      setTickets((prev) =>
        leavesFilter
          ? prev.filter((ticket) => ticket._id !== id)
          : prev.map((ticket) => (ticket._id === id ? { ...ticket, status } : ticket))
      )
      adjustCounts(current.status, status)
      if (leavesFilter) setTotal((prev) => Math.max(0, prev - 1))
    } catch {
      showToast('error', 'Could not update the ticket. Please try again.')
    }
  }

  async function handleDelete(id: string) {
    const removed = tickets.find((ticket) => ticket._id === id)
    try {
      await api.delete(`/improvements/${id}`)
      setTickets((prev) => prev.filter((ticket) => ticket._id !== id))
      setTotal((prev) => Math.max(0, prev - 1))
      if (removed) adjustCounts(removed.status, null)
    } catch {
      showToast('error', 'Could not delete the ticket. Please try again.')
    }
  }

  const showSkeleton = loading && tickets.length === 0
  const showLoadError = loadError && tickets.length === 0 && !loading
  const hasMore = tickets.length < total

  return {
    isOwner, user, draftScope, tickets, counts, total, page, loading, loadingMore, loadError,
    filter, setFilter, showForm, setShowForm, headerLogRef, restoreFormFocusRef, toast, load,
    handleLog, handleStatusChange, handleDelete, showSkeleton, showLoadError, hasMore,
  } as const
}
