import { parseDateOnly } from '@/lib/date'
import type { LeaveRequest, StaffMember } from '@/types'

// ── Helpers ──────────────────────────────────────────────────────────────────

export type FilterTab = 'all' | 'pending' | 'approved' | 'rejected' | 'cancelled'

export const STATUS_VARIANT: Record<string, 'warning' | 'success' | 'destructive' | 'secondary'> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'destructive',
  cancelled: 'secondary',
}

export const LEAVE_TYPE_COLORS: Record<string, string> = {
  annual: 'var(--color-guava-green)',
  sick: 'var(--color-info)',
  family: 'var(--color-guava-yellow)',
  unpaid: 'var(--color-muted)',
}

export const LEAVE_TYPES = ['annual', 'sick', 'family', 'unpaid'] as const

// How many names fit in a calendar cell before the rest have to be summarised.
export const CALENDAR_CELL_ENTRIES = 2

export function getStaffName(staffId: LeaveRequest['staffId']): string {
  if (typeof staffId === 'object' && staffId !== null) return staffId.name
  return staffId
}

export function formatDate(dateStr: string) {
  return parseDateOnly(dateStr).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })
}

// The approve/reject controls are icon-only and repeat once per row, so the
// accessible name has to carry the row context a sighted user reads across the
// table. "Approve" on its own tells a screen-reader user nothing about which
// request they are about to action.
export function leaveActionLabel(action: 'Approve' | 'Reject' | 'Cancel approved', req: LeaveRequest): string {
  return `${action} leave for ${getStaffName(req.staffId)}, ${formatDate(req.startDate)} to ${formatDate(req.endDate)}`
}

export function pluraliseDays(days: number): string {
  return `${days} ${days === 1 ? 'day' : 'days'}`
}

export const DEFAULT_WORK_DAYS = [1, 2, 3, 4, 5]
export const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]

export function workPattern(staff?: StaffMember): number[] {
  return staff?.workDays?.length ? staff.workDays : DEFAULT_WORK_DAYS
}

export function describePattern(days: number[]): string {
  return WEEK_ORDER.filter((d) => days.includes(d)).map((d) => DAY_LABELS[d]).join(', ')
}

// The backend charges the person's working days (Staff.workDays) and leaves out
// South African public holidays. The preview knows the pattern but not the
// holidays, so it is an upper bound and says so.
export function countWorkingDays(startDate: string, endDate: string, workDays: number[]): number {
  const start = parseDateOnly(startDate)
  const end = parseDateOnly(endDate)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) return 0
  let count = 0
  for (const cursor = new Date(start); cursor <= end; cursor.setDate(cursor.getDate() + 1)) {
    if (workDays.includes(cursor.getDay())) count += 1
  }
  return count
}

export function requestErrorMessage(error: unknown, fallback: string): string {
  const message = (error as { response?: { data?: { message?: unknown } } })?.response?.data?.message
  return typeof message === 'string' && message.trim() ? message : fallback
}
