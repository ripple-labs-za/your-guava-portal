import { CalendarDays, Percent, SlidersHorizontal } from '@/components/ui/glyphs'
import { formatZAR } from '@/lib/money'
import { parseDateOnly } from '@/lib/date'
import type { LocalEvent } from '@/types'

export type Notice = { type: 'success' | 'error'; message: string } | null
export type FactorTab = 'live' | 'rules' | 'events'

export const FACTOR_TABS: { key: FactorTab; label: string; Icon: typeof Percent }[] = [
  { key: 'live', label: 'Live Factors', Icon: SlidersHorizontal },
  { key: 'rules', label: 'Rules', Icon: Percent },
  { key: 'events', label: 'Events', Icon: CalendarDays },
]

/** The tab an arrow, Home or End key moves to from `current`, wrapping at both ends; null for any other key. */
export function nextFactorTab(current: FactorTab, key: string): FactorTab | null {
  const i = FACTOR_TABS.findIndex((t) => t.key === current)
  const last = FACTOR_TABS.length - 1
  const to = key === 'ArrowRight' ? (i === last ? 0 : i + 1)
    : key === 'ArrowLeft' ? (i === 0 ? last : i - 1)
    : key === 'Home' ? 0
    : key === 'End' ? last
    : null
  return to == null ? null : FACTOR_TABS[to].key
}

// #72: the window of a partial closure, e.g. " 08:00-11:00", when the API sends one.
export const closureWindowLabel = (event: LocalEvent) => {
  const window = (event as LocalEvent & { closureWindow?: { startTime?: string; endTime?: string } }).closureWindow
  return window?.startTime && window?.endTime ? ` ${window.startTime}-${window.endTime}` : ''
}

export const fmtPct = (value?: number | null) => {
  if (value == null || Number.isNaN(Number(value))) return '-'
  const number = Number(value || 0)
  return `${number > 0 ? '+' : ''}${Number(number.toFixed(1))}%`
}

export const fmtZar = (value?: number | null) => {
  if (value == null || Number.isNaN(Number(value))) return '-'
  return formatZAR(Number(value))
}

/**
 * Formats a calendar date without routing it through UTC.
 *
 * `new Date('2026-06-05T22:00:00Z')` is 6 June in Johannesburg and 5 June in
 * London; `new Date('2026-06-06')` is UTC midnight and renders a day early in
 * any negative-offset zone. Both shapes appear on this page — forecast
 * instants and date-only event strings — and both used to be handed straight
 * to `new Date`. This is the exact off-by-one the codebase already fixed on
 * Dashboard and DayCard, so an owner comparing Live Factors to Planning saw
 * two different days for the same forecast.
 */
export const fmtDate = (value: string) =>
  parseDateOnly(value).toLocaleDateString('en-ZA', { weekday: 'short', day: 'numeric', month: 'short' })
