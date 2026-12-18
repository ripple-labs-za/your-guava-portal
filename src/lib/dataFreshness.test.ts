import { describe, it, expect } from 'vitest'
import { dataFreshness } from './dataFreshness'

// Q-15: how recent the latest sale is and how many days hold sales are two facts; one green "up to date" hid the second.
const TODAY = '2026-12-18'
const last30 = Array.from({ length: 30 }, (_, i) => {
  const d = new Date(2026, 11, 18 - (30 - i), 12)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
})
const open = () => false
const withData = (dates: string[]) => dates.map((date) => ({ date, count: 3 }))

describe('dataFreshness', () => {
  it('keeps a recent latest sale apart from thin coverage: the second café is not "up to date"', () => {
    const f = dataFreshness({ latestDataDate: '2026-12-17', daysSinceLatest: 1, coverage30d: withData(['2026-12-16', '2026-12-17']) }, last30, open, TODAY)
    expect(f.recencyLabel).toBe('Latest sales 17 Dec')
    expect(f.behindLabel).toBeNull()
    expect(f.coverageLabel).toBe('2 of 30 days with data')
    expect(f.coverageComplete).toBe(false)
    expect(f.upToDate).toBe(false)
  })

  it('is up to date only when the latest sale is recent and every day holds sales', () => {
    const f = dataFreshness({ latestDataDate: '2026-12-17', daysSinceLatest: 1, coverage30d: withData(last30) }, last30, open, TODAY)
    expect(f.coverageLabel).toBe('30 of 30 days with data')
    expect(f.upToDate).toBe(true)
    expect(f.recency).toBe('current')
  })

  it('says how far behind the latest sale is, without folding it into coverage', () => {
    const f = dataFreshness({ latestDataDate: '2026-12-13', daysSinceLatest: 5, coverage30d: withData(last30.slice(0, 26)) }, last30, open, TODAY)
    expect(f.recency).toBe('behind')
    expect(f.recencyLabel).toBe('Latest sales 13 Dec')
    expect(f.behindLabel).toBe('5 days behind')
    expect(f.coverageLabel).toBe('26 of 30 days with data')
    expect(f.upToDate).toBe(false)
  })

  it('counts saved closed days out of the denominator unless they took sales', () => {
    const sundays = new Set(last30.filter((day) => new Date(`${day}T12:00:00`).getDay() === 0))
    const isClosed = (day: string) => sundays.has(day)
    const trading = last30.filter((day) => !sundays.has(day))
    const f = dataFreshness({ latestDataDate: '2026-12-17', daysSinceLatest: 1, coverage30d: withData(trading) }, last30, isClosed, TODAY)
    expect(f.coverageLabel).toBe(`${trading.length} of ${trading.length} trading days with data`)
    expect(f.upToDate).toBe(true)
  })

  it('names the year of a latest sale from another year, and has no coverage line before any data', () => {
    expect(dataFreshness({ latestDataDate: '2025-11-30', daysSinceLatest: 383, coverage30d: [] }, last30, open, TODAY).recencyLabel)
      .toBe('Latest sales 30 Nov 2025')
    const none = dataFreshness({ latestDataDate: null, daysSinceLatest: null, coverage30d: [] }, last30, open, TODAY)
    expect(none).toMatchObject({ recency: 'none', recencyLabel: 'No sales uploaded yet', coverageLabel: null, upToDate: false })
  })
})
