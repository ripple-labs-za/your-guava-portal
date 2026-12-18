import { useState } from 'react'
import { AlertCircle, UserPlus } from '@/components/ui/glyphs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toLocalDateOnly } from '@/lib/date'
import type { StaffMember } from '@/types'
import { requestErrorMessage } from '@/components/staff/staffText'
import { DEFAULT_WORK_DAYS, NO_WORK_DAYS_MESSAGE, WorkDaysField } from '@/components/staff/WorkDaysField'
import { ROLE_OPTIONS, parseRate, RATE_REQUIRED_MESSAGE } from '@/components/staff/staffForm'

interface AddStaffFormProps {
  onSubmit: (data: Omit<StaffMember, '_id' | 'isActive'>) => Promise<void>
  onCancel: () => void
}

export function AddStaffForm({ onSubmit, onCancel }: AddStaffFormProps) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [role, setRole] = useState<StaffMember['role']>('barista')
  const [hourlyRate, setHourlyRate] = useState('')
  const [startDate, setStartDate] = useState(toLocalDateOnly(new Date()))
  const [workDays, setWorkDays] = useState<number[]>(DEFAULT_WORK_DAYS)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name) return
    const rate = parseRate(hourlyRate)
    if (rate === null) {
      setFormError(RATE_REQUIRED_MESSAGE)
      return
    }
    if (workDays.length === 0) {
      setFormError(NO_WORK_DAYS_MESSAGE)
      return
    }
    setFormError(null)
    setSubmitting(true)
    try {
      await onSubmit({
        name,
        email: email.trim(),
        phone: phone.trim(),
        role,
        hourlyRate: rate,
        startDate,
        workDays,
      })
    } catch (error: unknown) {
      setFormError(requestErrorMessage(error, 'Could not add the staff member. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card className="mb-6">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm">Add Staff Member</CardTitle>
          <Button variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <Label htmlFor="staff-name" className="text-xs text-muted">Name *</Label>
            <Input id="staff-name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" />
          </div>
          <div>
            <Label htmlFor="staff-email" className="text-xs text-muted">Email</Label>
            <Input id="staff-email" type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" />
          </div>
          <div>
            <Label htmlFor="staff-phone" className="text-xs text-muted">Phone</Label>
            <Input id="staff-phone" maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="082 123 4567" />
          </div>
          <div>
            <Label htmlFor="staff-role" className="text-xs text-muted">Role</Label>
            <select
              id="staff-role"
              value={role}
              onChange={(e) => setRole(e.target.value as StaffMember['role'])}
              className="flex h-9 w-full rounded-lg border border-rule bg-sheet px-3 py-2 text-sm text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-guava-red"
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r.charAt(0).toUpperCase() + r.slice(1)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <Label htmlFor="staff-rate" className="text-xs text-muted">Hourly Rate (R) *</Label>
            <Input
              id="staff-rate"
              type="number"
              value={hourlyRate}
              onChange={(e) => setHourlyRate(e.target.value)}
              placeholder="55"
              min="0"
              step="0.5"
              aria-required="true"
            />
          </div>
          <div>
            <Label htmlFor="staff-start-date" className="text-xs text-muted">Start Date</Label>
            <Input id="staff-start-date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <WorkDaysField idPrefix="staff-add" value={workDays} onChange={setWorkDays} />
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
            <Button type="submit" variant="success" disabled={!name || submitting}>
              <UserPlus className="w-4 h-4" />
              {submitting ? 'Adding...' : 'Add Staff'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
