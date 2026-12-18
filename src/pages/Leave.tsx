import { AlertCircle, CalendarOff, Check, X, Plus } from '@/components/ui/glyphs'
import { AppLayout } from '@/components/layout/AppLayout'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { LoadFailed } from '@/components/ui/load-failed'
import { cn } from '@/lib/utils'
import { useLeave } from '@/pages/leave/useLeave'
import { STATUS_VARIANT, LEAVE_TYPE_COLORS, getStaffName, formatDate, leaveActionLabel } from '@/pages/leave/leaveRules'
import { ConfirmDialog } from '@/pages/leave/ConfirmDialog'
import { SubmitLeaveForm } from '@/pages/leave/SubmitLeaveForm'
import { LeaveCalendar } from '@/pages/leave/LeaveCalendar'

// ── Main ─────────────────────────────────────────────────────────────────────

export default function Leave() {
  const model = useLeave()
  const {
    isOwner, requests, staffList, filter, setFilter, loading, showForm, setShowForm,
    listFailure, staffFailure, actionError, confirmRequest, setConfirmRequest, loadData,
    handleSubmit, askToApprove, askToReject, askToCancel, FILTER_TABS,
  } = model

  return (
    <AppLayout title="Leave">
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

      {!showForm && (
        <div className="mb-4 flex justify-end">
          <Button size="sm" variant="success" onClick={() => setShowForm(true)}>
            <Plus className="w-4 h-4" />
            Request Leave
          </Button>
        </div>
      )}

      {/* Submit Leave Form */}
      {showForm && (staffFailure ? (
        <Card className="mb-4">
          <CardContent className="pt-5">
            <LoadFailed compact what="staff" reason={staffFailure} reassurance="A leave request needs the staff list, so none can be made until it loads." onRetry={loadData} />
            <div className="flex justify-center">
              <Button variant="ghost" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <SubmitLeaveForm staffList={staffList} onSubmit={handleSubmit} onCancel={() => setShowForm(false)} />
      ))}

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_400px] gap-6">
        {/* Leave Requests */}
        <div>
          {/* Filter Tabs */}
          <div className="flex items-center gap-1 mb-4 border-b border-border pb-px overflow-x-auto">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id)}
                className={cn(
                  'px-4 py-2.5 text-sm font-medium transition-colors relative',
                  filter === tab.id
                    ? 'text-guava-red-text'
                    : 'text-muted hover:text-text'
                )}
              >
                {tab.label}
                {filter === tab.id && (
                  <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-guava-red rounded-full" />
                )}
              </button>
            ))}
          </div>

          {/* Requests Table */}
          <Card>
            <CardContent className="pt-5">
              {loading ? (
                <div className="space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 rounded-lg" />
                  ))}
                </div>
              ) : listFailure ? (
                <LoadFailed what="leave requests" reason={listFailure} reassurance="Your requests are safe; this page just could not fetch them." onRetry={loadData} />
              ) : requests.length > 0 ? (
                <div role="region" aria-label="Leave requests" tabIndex={0}
                  className="overflow-x-auto rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-guava-red">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left py-2 pr-4 text-muted font-medium">Staff</th>
                        <th className="text-left py-2 px-4 text-muted font-medium">Type</th>
                        <th className="text-left py-2 px-4 text-muted font-medium">Dates</th>
                        <th className="text-right py-2 px-4 text-muted font-medium">Days</th>
                        <th className="text-center py-2 px-4 text-muted font-medium">Status</th>
                        {isOwner && <th className="text-right py-2 pl-4 text-muted font-medium">Actions</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {requests.map((req) => (
                        <tr key={req._id} className="border-b border-border last:border-0">
                          <td className="py-2.5 pr-4 text-text">{getStaffName(req.staffId)}</td>
                          <td className="py-2.5 px-4">
                            <Badge
                              variant="secondary"
                              className="text-xs"
                              style={{
                                color: LEAVE_TYPE_COLORS[req.type] ?? 'var(--color-muted)',
                                backgroundColor: `color-mix(in srgb, ${LEAVE_TYPE_COLORS[req.type] ?? 'var(--color-muted)'} 12%, transparent)`,
                              }}
                            >
                              {req.type}
                            </Badge>
                          </td>
                          <td className="py-2.5 px-4 text-muted text-xs">
                            {formatDate(req.startDate)} — {formatDate(req.endDate)}
                          </td>
                          <td className="py-2.5 px-4 text-right text-text tabular-nums">{req.days}</td>
                          <td className="py-2.5 px-4 text-center">
                            <Badge variant={STATUS_VARIANT[req.status] ?? 'secondary'} className="text-xs">
                              {req.status}
                            </Badge>
                          </td>
                          {isOwner && (
                            <td className="py-2.5 pl-4 text-right">
                              {req.status === 'pending' && (
                                <div className="flex items-center gap-1 justify-end">
                                  <Button
                                    aria-label={leaveActionLabel('Approve', req)}
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-guava-green hover:text-guava-green hover:bg-guava-green/10"
                                    onClick={() => askToApprove(req)}
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </Button>
                                  <Button
                                    aria-label={leaveActionLabel('Reject', req)}
                                    variant="ghost"
                                    size="icon"
                                    className="h-7 w-7 text-guava-red-text hover:text-guava-red-text hover:bg-guava-red/10"
                                    onClick={() => askToReject(req)}
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </Button>
                                </div>
                              )}
                              {req.status === 'approved' && (
                                <Button
                                  aria-label={leaveActionLabel('Cancel approved', req)}
                                  variant="ghost"
                                  size="sm"
                                  className="h-7 text-xs text-muted hover:text-text"
                                  onClick={() => askToCancel(req)}
                                >
                                  Cancel
                                </Button>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <CalendarOff className="w-8 h-8 text-muted mb-3" />
                  <p className="text-muted text-sm">No leave requests</p>
                  <p className="text-muted text-xs mt-1">
                    {filter !== 'all' ? 'Try changing the filter' : 'Submit a leave request to get started'}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Calendar */}
        <div>
          <LeaveCalendar />
        </div>
      </div>
    </AppLayout>
  )
}
