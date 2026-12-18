import { toLocalDateOnly } from '@/lib/date'
import type { Shift } from '@/types'

// ── Helpers ──────────────────────────────────────────────────────────────────

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export function getWeekStart(date: Date): Date {
  const d = new Date(date)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  d.setDate(diff)
  d.setHours(12, 0, 0, 0)
  return d
}
export function addDays(date: Date, days: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}
export function formatDateISO(date: Date): string {
  return toLocalDateOnly(date)
}
export function formatDateShort(date: Date): string {
  return date.toLocaleDateString('en-ZA', { day: 'numeric', month: 'short' })
}
export function getStaffName(staffId: Shift['staffId']): string {
  if (typeof staffId === 'object' && staffId !== null) return staffId.name
  return staffId
}
