import { useState } from 'react'
import { AlertCircle, Plus } from '@/components/ui/glyphs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { StaffMember } from '@/types'
import { LEAVE_TYPES, workPattern, describePattern, countWorkingDays, requestErrorMessage } from '@/pages/leave/leaveRules'

// ── Submit Leave Form ────────────────────────────────────────────────────────

export interface SubmitLeaveFormProps {
  staffList: StaffMember[]
  onSubmit: (data: { staffId: string; type: string; startDate: string; endDate: string; reason: string }) => Promise<void>
  onCancel: () => void
}

export function SubmitLeaveForm({ staffList, onSubmit, onCancel }: SubmitLeaveFormProps) {
  const [staffId, setStaffId] = useState('')
  const [type, setType] = useState<string>('annual')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const selected = staffList.find((s) => s._id === staffId)
  const pattern = workPattern(selected)
  const personName = selected?.name ?? 'this person'
  const workingDays = startDate && endDate ? countWorkingDays(startDate, endDate, pattern) : null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!staffId || !startDate || !endDate) return
    // Reversing the two dates is an ordinary date-picker slip. The backend
    // rejects it with a 400 the form used to discard, so pressing Submit simply
    // did nothing.
    if (endDate < startDate) {
      setFormError('The end date is before the start date. Pick an end date on or after the start date.')
      return
    }
    if (workingDays === 0) {
      setFormError(`That period has none of ${personName}'s working days (${describePattern(pattern)}). Pick dates ${personName} normally works.`)
      return
    }
    setFormError(null)
    setSubmitting(true)
    try {
      await onSubmit({ staffId, type, startDate, endDate, reason })
    } catch (error: unknown) {
      setFormError(requestErrorMessage(error, 'Could not submit the leave request. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card className="mb-6">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">Submit Leave Request</CardTitle>
          <Button variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <Label htmlFor="leave-staff" className="text-xs text-muted">Staff *</Label>
            <select
              id="leave-staff"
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
          <div>
            <Label htmlFor="leave-type" className="text-xs text-muted">Leave Type</Label>
            <select
              id="leave-type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="flex h-9 w-full rounded-lg border border-rule bg-sheet px-3 py-2 text-sm text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-guava-red"
            >
              {LEAVE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="leave-start-date" className="text-xs text-muted">Start Date *</Label>
            <Input id="leave-start-date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div>
            <Label htmlFor="leave-end-date" className="text-xs text-muted">End Date *</Label>
            <Input
              id="leave-end-date"
              type="date"
              value={endDate}
              min={startDate || undefined}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="leave-reason" className="text-xs text-muted">Reason (optional)</Label>
            <Input id="leave-reason" maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for leave..." />
          </div>
          {/* The day count was previously only revealed after the request was
              created, so an owner could not tell whether it would fit inside the
              remaining balance until it was too late to change it. */}
          {workingDays !== null && workingDays > 0 && (
            <div className="sm:col-span-2 lg:col-span-3 -mt-1">
              <p className="text-xs text-muted">
                This request counts as{' '}
                <span className="text-text font-medium">{workingDays} working {workingDays === 1 ? 'day' : 'days'}</span> for {personName}.
                Public holidays are not charged, so the recorded count can be lower.
              </p>
            </div>
          )}
          {formError && (
            <div
              role="alert"
              className="sm:col-span-2 lg:col-span-3 flex items-start gap-2 rounded-lg border border-danger/40 bg-danger/20 px-3 py-2"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" />
              <p className="text-xs text-danger">{formError}</p>
            </div>
          )}
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end">
            <Button type="submit" variant="success" disabled={!staffId || !startDate || !endDate || submitting}>
              <Plus className="w-4 h-4" />
              {submitting ? 'Submitting...' : 'Submit Request'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
