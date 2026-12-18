import { useState, useMemo } from 'react'
import { Link } from 'react-router'
import { Clock, AlertTriangle, X } from '@/components/ui/glyphs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { LoadFailed } from '@/components/ui/load-failed'
import { cn } from '@/lib/utils'
import { requestErrorMessage } from '@/components/staff/staffText'
import { ROLE_COLORS, FALLBACK_ROLE_COLOR } from '@/components/staff/roleColors'
import type { Shift, StaffMember, ShiftSummary } from '@/types'
import { getStaffName } from '@/pages/roster/shiftDates'

// ── Add Shift Form ───────────────────────────────────────────────────────────

export interface AddShiftFormProps {
  date: string
  staffList: StaffMember[]
  onSubmit: (data: { staffId: string; date: string; startTime: string; endTime: string; notes: string }) => Promise<void>
  onCancel: () => void
}
export function AddShiftForm({ date, staffList, onSubmit, onCancel }: AddShiftFormProps) {
  const [staffId, setStaffId] = useState('')
  const [startTime, setStartTime] = useState('08:00')
  const [endTime, setEndTime] = useState('16:00')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!staffId) return
    setFormError(null)
    setSubmitting(true)
    try {
      await onSubmit({ staffId, date, startTime, endTime, notes })
    } catch (error: unknown) {
      // D-009: the server words the refusal (overlap, approved leave, times);
      // show it verbatim and keep what the manager typed.
      setFormError(requestErrorMessage(error, 'Could not add the shift. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-sheet border border-border rounded-lg p-3 mt-2 space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-text text-xs font-medium">Add Shift</p>
        <button
          type="button"
          aria-label="Close the Add Shift form"
          onClick={onCancel}
          className="text-muted hover:text-text"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div>
        <Label htmlFor={`shift-staff-${date}`} className="text-xs text-muted">Staff</Label>
        <select
          id={`shift-staff-${date}`}
          value={staffId}
          onChange={(e) => setStaffId(e.target.value)}
          className="flex h-9 w-full rounded-lg border border-rule bg-sheet px-3 py-2 text-sm text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-guava-red"
        >
          <option value="">Select staff</option>
          {staffList.filter((s) => s.isActive).map((s) => (
            <option key={s._id} value={s._id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label htmlFor={`shift-start-${date}`} className="text-xs text-muted">Start</Label>
          <Input id={`shift-start-${date}`} type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        </div>
        <div>
          <Label htmlFor={`shift-end-${date}`} className="text-xs text-muted">End</Label>
          <Input id={`shift-end-${date}`} type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
        </div>
      </div>
      <div>
        <Label htmlFor={`shift-notes-${date}`} className="text-xs text-muted">Notes (optional)</Label>
        <Input id={`shift-notes-${date}`} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Any notes..." />
      </div>
      {formError && (
        <p role="alert" className="text-xs leading-4 text-danger">
          {formError}
        </p>
      )}
      <Button type="submit" size="sm" variant="success" className="w-full" disabled={!staffId || submitting}>
        {submitting ? 'Adding...' : 'Add Shift'}
      </Button>
    </form>
  )
}
// ── Shift Card ───────────────────────────────────────────────────────────────

export function ShiftCard({ shift }: { shift: Shift }) {
  return (
    <div className="bg-sheet border border-border rounded-lg p-2.5 mb-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
        <span className="min-w-0 text-text text-xs font-medium wrap-break-word">{getStaffName(shift.staffId)}</span>
        <Badge
          variant={shift.type === 'overtime' ? 'warning' : 'secondary'}
          className="text-[9px] px-1.5 py-0"
        >
          {shift.type}
        </Badge>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 text-muted">
        <Clock className="w-3 h-3 shrink-0" />
        <span className="text-xs">
          {shift.startTime} — {shift.endTime}{shift.endsNextDay ? ' (next day)' : ''}
        </span>
        <span className="text-xs text-muted ml-auto">{shift.hoursWorked}h</span>
      </div>
      {shift.notes && (
        <p className="text-xs text-muted mt-1 wrap-break-word">{shift.notes}</p>
      )}
    </div>
  )
}
// ── Staff Sidebar ────────────────────────────────────────────────────────────

export function StaffSidebar({
  staffList,
  summaries,
  loading,
  failure,
  onRetry,
}: {
  staffList: StaffMember[]
  summaries: ShiftSummary[]
  loading: boolean
  failure: string | null
  onRetry: () => void
}) {
  const summaryMap = useMemo(() => {
    const map = new Map<string, ShiftSummary>()
    summaries.forEach((s) => map.set(s.staffId, s))
    return map
  }, [summaries])

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Staff</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-10 rounded-lg" />
            ))}
          </div>
        ) : failure ? (
          <LoadFailed compact what="staff and hours" reason={failure} reassurance="Shifts are unchanged." onRetry={onRetry} />
        ) : staffList.length > 0 ? (
          <div className="space-y-2">
            {staffList.filter((s) => s.isActive).map((staff) => {
              const summary = summaryMap.get(staff._id)
              const totalHours = summary?.totalHours ?? 0
              // The server owns the BCEA rule (45 h per calendar week); 45 is only the fallback.
              const isOvertime = summary?.overThreshold ?? totalHours > 45
              return (
                <div
                  key={staff._id}
                  className="flex items-center justify-between py-1.5 border-b border-border last:border-0"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-text text-xs font-medium truncate">{staff.name}</span>
                    <Badge
                      variant="secondary"
                      className="text-[9px] px-1.5 py-0 shrink-0"
                      style={{
                        color: ROLE_COLORS[staff.role] ?? FALLBACK_ROLE_COLOR,
                        backgroundColor: `${ROLE_COLORS[staff.role] ?? FALLBACK_ROLE_COLOR}18`,
                      }}
                    >
                      {staff.role}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={cn('text-xs tabular-nums', isOvertime ? 'text-guava-red-text font-bold' : 'text-muted')}>
                      {totalHours.toFixed(1)}h
                    </span>
                    {isOvertime && (
                      <Badge variant="destructive" className="text-[9px] px-1.5 py-0">
                        <AlertTriangle className="w-2.5 h-2.5 mr-0.5" />
                        OT
                      </Badge>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="text-muted text-xs text-center py-4 space-y-2">
            <p>No staff found</p>
            <Link to="/staff" className="inline-block text-guava-green underline underline-offset-2">Add staff in Staff</Link>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
