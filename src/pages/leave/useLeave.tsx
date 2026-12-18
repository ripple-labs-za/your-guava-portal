import { useState, useEffect, useCallback } from 'react'
import { loadFailureReason } from '@/components/ui/load-failed'
import api from '@/lib/api'
import { useAuth } from '@/hooks/useAuth'
import type { LeaveRequest, StaffMember } from '@/types'
import { type FilterTab, getStaffName, formatDate, pluraliseDays, requestErrorMessage } from '@/pages/leave/leaveRules'
import { type ConfirmRequest } from '@/pages/leave/ConfirmDialog'

export function useLeave() {
  const { isOwner } = useAuth()
  const [requests, setRequests] = useState<LeaveRequest[]>([])
  const [staffList, setStaffList] = useState<StaffMember[]>([])
  const [filter, setFilter] = useState<FilterTab>('all')
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  // A rejected request used to be indistinguishable from a genuinely empty one:
  // the page told the owner "No leave requests" when the server was unreachable.
  const [listFailure, setListFailure] = useState<string | null>(null)
  const [staffFailure, setStaffFailure] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null)

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      const statusParam = filter === 'all' ? '' : `?status=${filter}`
      const [leaveResult, staffResult] = await Promise.allSettled([
        api.get<{ requests: LeaveRequest[] }>(`/leave${statusParam}`),
        api.get<{ staff: StaffMember[] }>('/staff'),
      ])
      setListFailure(leaveResult.status === 'rejected' ? loadFailureReason(leaveResult.reason) : null)
      setRequests(leaveResult.status === 'fulfilled' ? leaveResult.value.data?.requests ?? [] : [])
      setStaffFailure(staffResult.status === 'rejected' ? loadFailureReason(staffResult.reason) : null)
      setStaffList(staffResult.status === 'fulfilled' ? staffResult.value.data?.staff ?? [] : [])
    } finally {
      setLoading(false)
    }
  }, [filter])

  useEffect(() => {
    loadData()
  }, [loadData])

  async function handleSubmit(data: { staffId: string; type: string; startDate: string; endDate: string; reason: string }) {
    // Deliberately unguarded: SubmitLeaveForm owns the inline error for its own
    // submission, and swallowing the rejection here would hide it.
    await api.post('/leave', data)
    setShowForm(false)
    await loadData()
  }

  function askToApprove(req: LeaveRequest) {
    const staffName = getStaffName(req.staffId)
    const spendsBalance = req.type !== 'unpaid'
    setActionError(null)
    setConfirmRequest({
      title: `Approve ${pluraliseDays(req.days)} of ${req.type} leave for ${staffName}?`,
      body: spendsBalance
        ? `${staffName} will be booked off from ${formatDate(req.startDate)} to ${formatDate(req.endDate)}, and ${pluraliseDays(req.days)} will be taken off their ${req.type} leave balance for this leave cycle straight away. If this was a mistake, you can cancel the approved leave later and the days go back.`
        : `${staffName} will be booked off from ${formatDate(req.startDate)} to ${formatDate(req.endDate)}. Unpaid leave is not deducted from an entitlement, and you can cancel it later if plans change.`,
      confirmLabel: `Approve ${pluraliseDays(req.days)}`,
      destructive: false,
      onConfirm: () => runAction(() => api.put(`/leave/${req._id}/approve`), 'Could not approve the request.'),
    })
  }

  function askToReject(req: LeaveRequest) {
    const staffName = getStaffName(req.staffId)
    setActionError(null)
    setConfirmRequest({
      title: `Reject ${staffName}'s ${req.type} leave request?`,
      body: `${staffName} will not be booked off for ${formatDate(req.startDate)} to ${formatDate(req.endDate)}. This cannot be undone — ${staffName} would have to submit a new request.`,
      confirmLabel: 'Reject request',
      destructive: true,
      onConfirm: () => runAction(() => api.put(`/leave/${req._id}/reject`), 'Could not reject the request.'),
    })
  }

  function askToCancel(req: LeaveRequest) {
    const staffName = getStaffName(req.staffId)
    const returnsDays = req.type !== 'unpaid'
    setActionError(null)
    setConfirmRequest({
      title: `Cancel ${staffName}'s approved ${req.type} leave?`,
      body: returnsDays
        ? `${staffName} will no longer be booked off from ${formatDate(req.startDate)} to ${formatDate(req.endDate)}, and ${pluraliseDays(req.days)} go back to their ${req.type} leave balance.`
        : `${staffName} will no longer be booked off from ${formatDate(req.startDate)} to ${formatDate(req.endDate)}.`,
      confirmLabel: 'Cancel the leave',
      dismissLabel: 'Keep it',
      destructive: true,
      onConfirm: () => runAction(() => api.put(`/leave/${req._id}/cancel`, {}), 'Could not cancel the leave.'),
    })
  }

  // Every one of these rejections used to become an unhandled promise rejection:
  // the row stayed 'pending', loadData never ran, and the owner had no way to
  // tell whether the decision had landed.
  async function runAction(call: () => Promise<unknown>, fallback: string) {
    try {
      await call()
      setConfirmRequest(null)
      await loadData()
    } catch (error: unknown) {
      setConfirmRequest(null)
      setActionError(requestErrorMessage(error, fallback))
    }
  }

  const FILTER_TABS: { id: FilterTab; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'pending', label: 'Pending' },
    { id: 'approved', label: 'Approved' },
    { id: 'rejected', label: 'Rejected' },
    { id: 'cancelled', label: 'Cancelled' },
  ]

  return {
    isOwner, requests, staffList, filter, setFilter, loading, showForm, setShowForm,
    listFailure, staffFailure, actionError, confirmRequest, setConfirmRequest, loadData,
    handleSubmit, askToApprove, askToReject, askToCancel, FILTER_TABS,
  } as const
}
