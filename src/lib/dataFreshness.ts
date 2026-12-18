import { parseDateOnly } from '@/lib/date'

/** One day of GET /transactions/status coverage30d. */
export interface CoverageDay { date: string; count: number }

export interface FreshnessInput {
  latestDataDate: string | null
  daysSinceLatest: number | null
  coverage30d: CoverageDay[]
}

export interface Freshness {
  /** How recent the latest sale is: current (today or yesterday), behind (2 to 7 days), stale, or none. */
  recency: 'none' | 'current' | 'behind' | 'stale'
  recencyLabel: string
  behindLabel: string | null
  /** "2 of 30 days with data"; null before any sales exist. */
  coverageLabel: string | null
  coverageComplete: boolean
  /** Only when the latest sale is current AND every expected day holds sales. */
  upToDate: boolean
}

const shortDate = (day: string, today: string) => parseDateOnly(day).toLocaleDateString('en-ZA', {
  day: 'numeric', month: 'short', ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }),
})

/**
 * Recency and coverage are two facts (Q-15). A café with sales yesterday and on no other day was told "Data is up to
 * date"; now it reads "Latest sales 17 Dec" and "2 of 30 days with data". `days` are the last 30 completed days the
 * strip draws; a day closed in saved trading hours leaves the count unless it took sales anyway.
 */
export function dataFreshness(status: FreshnessInput | null, days: string[], isClosed: (day: string) => boolean, today: string): Freshness {
  const latest = status?.latestDataDate ?? null
  if (!latest) {
    return { recency: 'none', recencyLabel: 'No sales uploaded yet', behindLabel: null, coverageLabel: null, coverageComplete: false, upToDate: false }
  }
  const since = status?.daysSinceLatest ?? null
  const recency = since !== null && since < 2 ? 'current' : since !== null && since <= 7 ? 'behind' : 'stale'
  const counts = new Map((status?.coverage30d ?? []).map((day) => [day.date, day.count]))
  const hasData = (day: string) => (counts.get(day) ?? 0) > 0
  const expected = days.filter((day) => hasData(day) || !isClosed(day))
  const withData = expected.filter(hasData).length
  const anyClosed = expected.length < days.length
  const coverageComplete = withData >= expected.length
  return {
    recency,
    recencyLabel: `Latest sales ${shortDate(latest, today)}`,
    behindLabel: since !== null && since >= 2 ? `${since} day${since === 1 ? '' : 's'} behind` : null,
    coverageLabel: `${withData} of ${expected.length} ${anyClosed ? 'trading days' : 'days'} with data`,
    coverageComplete,
    upToDate: recency === 'current' && coverageComplete,
  }
}
