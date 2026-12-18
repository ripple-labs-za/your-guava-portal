import { describe, expect, it } from 'vitest'
import {
  DEFAULT_HOURS_REASON, excludedNote, formatAccuracyPercent, historyAccuracyDetail, NOT_COUNTED_REASON, notCountedReasonText,
} from './historyAccuracy'

describe('history accuracy explanations', () => {
  it('separates measured revenue, item error and excluded days', () => {
    expect(historyAccuracyDetail({
      rowCount: 2, avgDailyRevenueAccuracy: 83.3, overallRevenueAccuracy: 99,
      avgItemAccuracy: 61.6, excludedRowCount: 3,
      totalPredictedRevenue: 100, totalActualRevenue: 100, variance: 0, variancePct: 0,
    }, 'live')).toBe('Typical day across 2 live days · 99.0% on period totals · Per item: 61.6% · 3 building-history days not counted')
  })

  it('distinguishes missing backtests from backtests that were all excluded', () => {
    expect(historyAccuracyDetail(undefined, 'backtest')).toBe('No retrospective backtests in this period')
    expect(historyAccuracyDetail({
      rowCount: 0, excludedRowCount: 1, overallRevenueAccuracy: null,
      avgDailyRevenueAccuracy: null, totalPredictedRevenue: 0, totalActualRevenue: 0,
      variance: 0, variancePct: null,
    }, 'backtest')).toBe('No counted retrospective backtests in this period · 1 building-history day not counted')
  })

  it('names default-hours closures apart from building-history days (Q-16)', () => {
    expect(excludedNote({
      rowCount: 3, excludedRowCount: 3, excludedDefaultHoursCount: 1, overallRevenueAccuracy: 90,
      avgDailyRevenueAccuracy: 90, totalPredictedRevenue: 100, totalActualRevenue: 100, variance: 0, variancePct: 0,
    })).toBe(' · 2 building-history days not counted · 1 default-hours closure not counted')
    expect(excludedNote({
      rowCount: 3, excludedRowCount: 2, excludedDefaultHoursCount: 2, overallRevenueAccuracy: 90,
      avgDailyRevenueAccuracy: 90, totalPredictedRevenue: 100, totalActualRevenue: 100, variance: 0, variancePct: 0,
    })).toBe(' · 2 default-hours closures not counted')
    expect(notCountedReasonText('default_hours')).toBe(DEFAULT_HOURS_REASON)
    expect(notCountedReasonText('building_history')).toBe(NOT_COUNTED_REASON)
    expect(notCountedReasonText(undefined)).toBe(NOT_COUNTED_REASON)
  })

  it('keeps absent item figures absent and formats signed percentages safely', () => {
    expect(excludedNote()).toBe('')
    expect(formatAccuracyPercent(null)).toBe('-')
    expect(formatAccuracyPercent(Number.NaN)).toBe('-')
    expect(formatAccuracyPercent(12.25, true)).toBe('+12.3%')
    expect(formatAccuracyPercent(-12.25, true)).toBe('-12.3%')
    expect(historyAccuracyDetail(undefined, 'live')).not.toContain('Per item:')
  })
})
