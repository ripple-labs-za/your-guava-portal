import { useState, useEffect, useCallback } from 'react'
import { AlertCircle, UserPlus } from '@/components/ui/glyphs'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { LoadFailed, loadFailureReason } from '@/components/ui/load-failed'
import api from '@/lib/api'
import { useAuth } from '@/hooks/useAuth'
import type { StaffMember, LeaveBalanceData } from '@/types'
import { type LeaveAdjustment } from '@/components/staff/AdjustLeaveForm'
import { requestErrorMessage } from '@/components/staff/staffText'
import { type ConfirmRequest, ConfirmDialog } from '@/components/staff/staffForm'
import { AddStaffForm } from '@/components/staff/AddStaffForm'
import { StaffCard } from '@/components/staff/StaffCard'

export default function Staff() {
  const { isOwner } = useAuth()
  const [staffList, setStaffList] = useState<StaffMember[]>([])
  const [balances, setBalances] = useState<LeaveBalanceData[]>([])
  const [loading, setLoading] = useState(true)
  const [showAddForm, setShowAddForm] = useState(false)
  // A 500, a 403 or a dropped connection all used to render as the onboarding
  // empty state, telling an owner with twelve staff that they have none.
  const [staffFailure, setStaffFailure] = useState<string | null>(null)
  const [balancesFailure, setBalancesFailure] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null)

  // `quiet` refreshes in place: the skeleton would unmount the cards, and with
  // them an open form that still has something to say (the adjust warning).
  const loadData = useCallback(async ({ quiet = false }: { quiet?: boolean } = {}) => {
    if (!quiet) setLoading(true)
    try {
      const [staffResult, balancesResult] = await Promise.allSettled([
        api.get<{ staff: StaffMember[] }>('/staff'),
        api.get<{ balances: LeaveBalanceData[] }>('/leave/balances'),
      ])
      setStaffFailure(staffResult.status === 'rejected' ? loadFailureReason(staffResult.reason) : null)
      setStaffList(staffResult.status === 'fulfilled' ? staffResult.value.data?.staff ?? [] : [])
      setBalancesFailure(balancesResult.status === 'rejected' ? loadFailureReason(balancesResult.reason) : null)
      setBalances(balancesResult.status === 'fulfilled' ? balancesResult.value.data?.balances ?? [] : [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const balanceMap = new Map<string, LeaveBalanceData>()
  balances.forEach((balance) => {
    const staffId = typeof balance.staffId === 'string' ? balance.staffId : balance.staffId._id
    balanceMap.set(staffId, balance)
  })

  // handleAdd and handleEdit deliberately let their rejection through: the form
  // that made the call owns the inline message, and catching here would hide it.
  async function handleAdd(data: Omit<StaffMember, '_id' | 'isActive'>) {
    await api.post('/staff', data)
    setShowAddForm(false)
    await loadData()
  }

  async function handleEdit(id: string, data: Partial<StaffMember>) {
    await api.put(`/staff/${id}`, data)
    await loadData()
  }

  async function handleAdjustLeave(staffId: string, data: LeaveAdjustment) {
    const res = await api.put<{ warning?: string }>(`/leave/balances/${staffId}`, data)
    await loadData({ quiet: true })
    return res?.data?.warning
  }

  function askToDeactivate(staff: StaffMember) {
    setActionError(null)
    setConfirmRequest({
      title: `Deactivate ${staff.name}?`,
      body: `${staff.name} will be removed from this page, from the roster and its staff list, and from the leave request form. Their scheduled shifts that have not started yet are cancelled and their pending leave requests are withdrawn. Past shifts and approved leave are kept, but the portal has no way to bring them back — that needs a support request.`,
      confirmLabel: 'Deactivate',
      onConfirm: async () => {
        try {
          await api.put(`/staff/${staff._id}`, { isActive: false })
          setConfirmRequest(null)
          await loadData()
        } catch (error: unknown) {
          setConfirmRequest(null)
          setActionError(requestErrorMessage(error, `Could not deactivate ${staff.name}.`))
        }
      },
    })
  }

  return (
    <AppLayout title="Staff">
      {confirmRequest && (
        <ConfirmDialog request={confirmRequest} onCancel={() => setConfirmRequest(null)} />
      )}

      {actionError && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2.5 rounded-lg border border-danger/40 bg-danger/20 px-3.5 py-3"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
          <p className="text-sm text-danger">{actionError}</p>
        </div>
      )}

      {isOwner && !showAddForm && (
        <div className="mb-4 flex justify-end">
          <Button size="sm" variant="success" onClick={() => setShowAddForm(true)}>
            <UserPlus className="w-4 h-4" />
            Add Staff
          </Button>
        </div>
      )}

      {/* Add Staff Form */}
      {isOwner && showAddForm && (
        <AddStaffForm onSubmit={handleAdd} onCancel={() => setShowAddForm(false)} />
      )}

      {!loading && !staffFailure && balancesFailure && (
        <div className="mb-4 rounded-lg border border-danger/40 bg-danger/20 px-3.5">
          <LoadFailed compact what="leave balances" reason={balancesFailure} reassurance="Staff are shown without their leave days until they load." onRetry={() => loadData()} />
        </div>
      )}

      {/* Staff Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="pt-5 pb-5">
                <Skeleton className="h-4 w-32 mb-3" />
                <Skeleton className="h-3 w-24 mb-2" />
                <Skeleton className="h-3 w-28 mb-2" />
                <Skeleton className="h-3 w-20" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : staffFailure ? (
        <LoadFailed what="staff" reason={staffFailure} reassurance="Nobody has been removed; this page just could not fetch your team." onRetry={() => loadData()} />
      ) : staffList.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {staffList.map((staff) => (
            <StaffCard
              key={staff._id}
              staff={staff}
              balance={balanceMap.get(staff._id)}
              canManage={isOwner}
              onEdit={handleEdit}
              onDeactivate={askToDeactivate}
              onAdjustLeave={handleAdjustLeave}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center min-h-75 text-center">
          <div className="w-14 h-14 flex items-center justify-center mb-4">
            <UserPlus className="w-7 h-7 text-muted" />
          </div>
          <h2 className="text-text text-lg font-semibold mb-2">No staff yet</h2>
          {isOwner ? (
            <>
              <p className="text-muted text-sm mb-6 max-w-xs">Add your first staff member to get started with scheduling.</p>
              <Button variant="success" onClick={() => setShowAddForm(true)}>
                <UserPlus className="w-4 h-4" />
                Add Staff
              </Button>
            </>
          ) : (
            <p className="text-muted text-sm max-w-xs">
              Nobody has been added to this cafe yet. Ask the account owner to add your team.
            </p>
          )}
        </div>
      )}
    </AppLayout>
  )
}
