import type { ForecastHistoryAccuracySummary, ForecastHistoryRow } from '@/types'

export interface AccuracyPayload {
  avgAccuracy: number | null
  avgItemAccuracy?: number | null
  itemAccuracyDays?: number
  excludedInsufficientDays?: number
  /** Q-16: days closed only by the default trading hours, left out of avgAccuracy. */
  excludedDefaultHoursDays?: number
  basisNote?: string | null
  /** Which set avgAccuracy was computed over. See DECISIONS D-004. */
  basis?: 'live' | 'backtest' | 'none'
  liveCount?: number
  backtestCount?: number
  liveFrom?: string | null
  forecasts: {
    date: string
    accuracy: number
    totalPredictedRevenue: number
    actualRevenue?: number | null
    actualTransactionCount?: number | null
    actualsUpdatedAt?: string | null
  }[]
}

export const NOT_COUNTED_REASON =
  'This day was still building history, so it is not in the accuracy figures.'

// Q-16: the server's rule (accuracyScope.js) leaves out a day closed only by the default trading hours, in History and
// in the headline alike, so the two always give the same reason.
export const DEFAULT_HOURS_REASON =
  'Closed by the default trading hours, not hours you set, so this day is not in the accuracy figures. Set your hours in Settings to count days like it.'

export function notCountedReasonText(reason?: ForecastHistoryRow['notCountedReason']) {
  return reason === 'default_hours' ? DEFAULT_HOURS_REASON : NOT_COUNTED_REASON
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

export function defaultHoursNote(n: number) {
  return `${plural(n, 'default-hours closure')} not counted`
}

export function formatAccuracyPercent(value: number | null | undefined, showSign = false) {
  if (value == null || !Number.isFinite(value)) return '-'
  return `${showSign && value > 0 ? '+' : ''}${value.toFixed(1)}%`
}

export function excludedNote(summary?: ForecastHistoryAccuracySummary) {
  const defaultHours = summary?.excludedDefaultHoursCount ?? 0
  const building = (summary?.excludedRowCount ?? 0) - defaultHours
  return [
    building > 0 ? ` · ${plural(building, 'building-history day')} not counted` : '',
    defaultHours > 0 ? ` · ${defaultHoursNote(defaultHours)}` : '',
  ].join('')
}

export function historyAccuracyDetail(
  summary: ForecastHistoryAccuracySummary | undefined,
  basis: 'live' | 'backtest',
) {
  const n = summary?.rowCount ?? 0
  const description = basis === 'live' ? 'live' : 'retrospective'
  const empty = basis === 'live'
    ? 'No completed live forecasts in this period'
    : (summary?.excludedRowCount ?? 0) > 0
      ? 'No counted retrospective backtests in this period'
      : 'No retrospective backtests in this period'
  const detail = n > 0
    ? `Typical day across ${n} ${description} day${n === 1 ? '' : 's'} · ${formatAccuracyPercent(summary?.overallRevenueAccuracy)} on period totals`
    : empty
  const item = n > 0 && Number.isFinite(summary?.avgItemAccuracy)
    ? ` · Per item: ${formatAccuracyPercent(summary?.avgItemAccuracy)}`
    : ''
  return `${detail}${item}${excludedNote(summary)}`
}
