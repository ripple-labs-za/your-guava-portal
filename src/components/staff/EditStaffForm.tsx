import { useState } from 'react'
import { AlertCircle } from '@/components/ui/glyphs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { StaffMember } from '@/types'
import { requestErrorMessage } from '@/components/staff/staffText'
import { DEFAULT_WORK_DAYS, NO_WORK_DAYS_MESSAGE, WorkDaysField } from '@/components/staff/WorkDaysField'
import { ROLE_OPTIONS, payRate, parseRate, RATE_REQUIRED_MESSAGE } from '@/components/staff/staffForm'

interface EditStaffFormProps {
  staff: StaffMember
  onSave: (id: string, data: Partial<StaffMember>) => Promise<void>
  onCancel: () => void
}

export function EditStaffForm({ staff, onSave, onCancel }: EditStaffFormProps) {
  const [name, setName] = useState(staff.name)
  const [email, setEmail] = useState(staff.email ?? '')
  const [phone, setPhone] = useState(staff.phone ?? '')
  const [role, setRole] = useState<StaffMember['role']>(staff.role)
  // payRate(), not String(staff.hourlyRate): the backend withholds the rate from
  // managers, which seeded this input with the literal text 'undefined'.
  const [hourlyRate, setHourlyRate] = useState(() => {
    const rate = payRate(staff)
    return rate === null ? '' : String(rate)
  })
  const [startDate, setStartDate] = useState(staff.startDate?.slice(0, 10) ?? '')
  const [workDays, setWorkDays] = useState<number[]>(staff.workDays?.length ? staff.workDays : DEFAULT_WORK_DAYS)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const fieldId = (field: string) => `staff-${staff._id}-${field}`

  async function handleSave() {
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
      // Explicit empty strings, not undefined: JSON.stringify drops undefined
      // entirely, so the key never reached the server and the backend's
      // `...(email !== undefined && { email })` merge kept the old value. An
      // owner could never remove a departed staff member's personal number.
      await onSave(staff._id, {
        name,
        email: email.trim(),
        phone: phone.trim(),
        role,
        hourlyRate: rate,
        ...(startDate ? { startDate } : {}),
        workDays,
      })
    } catch (error: unknown) {
      setFormError(requestErrorMessage(error, 'Could not save the changes. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-3 pt-3 border-t border-border">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor={fieldId('name')} className="text-xs text-muted">Edit name</Label>
          <Input id={fieldId('name')} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div>
          <Label htmlFor={fieldId('email')} className="text-xs text-muted">Edit email</Label>
          <Input id={fieldId('email')} type="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <Label htmlFor={fieldId('phone')} className="text-xs text-muted">Edit phone</Label>
          <Input id={fieldId('phone')} maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <div>
          <Label htmlFor={fieldId('role')} className="text-xs text-muted">Edit role</Label>
          <select
            id={fieldId('role')}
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
          <Label htmlFor={fieldId('rate')} className="text-xs text-muted">Edit hourly rate (R)</Label>
          <Input
            id={fieldId('rate')}
            type="number"
            value={hourlyRate}
            onChange={(e) => setHourlyRate(e.target.value)}
            min="0"
            step="0.5"
            aria-required="true"
          />
        </div>
        <div>
          {/* Start date drives tenure and leave accrual, the add form pre-fills
              today, and PUT /staff/:id has always accepted it — there was simply
              no way to correct a retrospective capture. */}
          <Label htmlFor={fieldId('start-date')} className="text-xs text-muted">Edit start date</Label>
          <Input
            id={fieldId('start-date')}
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
          />
        </div>
        <WorkDaysField idPrefix={`staff-${staff._id}`} value={workDays} onChange={setWorkDays} />
      </div>
      {formError && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-danger/40 bg-danger/20 px-3 py-2">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-danger" />
          <p className="text-xs text-danger">{formError}</p>
        </div>
      )}
      <div className="flex items-center gap-2 justify-end">
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="success" size="sm" onClick={handleSave} disabled={submitting}>
          {submitting ? 'Saving...' : 'Save'}
        </Button>
      </div>
    </div>
  )
}
