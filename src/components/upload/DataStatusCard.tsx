import { useState } from 'react'
import { dataFreshness } from '@/lib/dataFreshness'
import { Upload, CheckCircle, TrendingUp } from '@/components/ui/glyphs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { addLocalDays, parseDateOnly, toLocalDateOnly } from '@/lib/date'
import type { TradingHoursEntry } from '@/types'
import { type DataStatus } from '@/components/upload/uploadProgress'

function buildLast30Days(): string[] {
  const days: string[] = []
  for (let i = 30; i >= 1; i--) {
    days.push(toLocalDateOnly(addLocalDays(new Date(), -i)))
  }
  return days
}

// `new Date('2026-05-04')` is parsed as UTC midnight, so west of UTC every
// date-only key rendered as the day before. parseDateOnly pins it to local noon.
function formatDate(iso: string): string {
  return parseDateOnly(iso).toLocaleDateString('en-ZA')
}

function monthsSpan(earliest: string, latest: string): string {
  const e = parseDateOnly(earliest)
  const l = parseDateOnly(latest)
  const months = (l.getFullYear() - e.getFullYear()) * 12 + (l.getMonth() - e.getMonth())
  if (months <= 0) return '< 1 month'
  if (months === 1) return '1 month'
  return `${months} months`
}

export function DataStatusCard({
  status,
  tradingHours,
  loading,
  error,
  uploadDisabled,
  onRetry,
  onUploadClick,
}: {
  status: DataStatus | null
  tradingHours: TradingHoursEntry[]
  loading: boolean
  error: boolean
  uploadDisabled: boolean
  onRetry: () => void
  onUploadClick: () => void
}) {
  const [index, setIndex] = useState(29)
  const days30 = buildLast30Days()
  const today = toLocalDateOnly(new Date())
  const coverageMap = new Map<string, number>()
  status?.coverage30d.forEach((c) => coverageMap.set(c.date, c.count))
  const closedWeekdays = new Set(tradingHours.filter((day) => day.isOpen === false).map((day) => day.dayOfWeek))
  const isScheduledClosed = (day: string) => closedWeekdays.has(parseDateOnly(day).getDay())
  const emptyDayCount = days30.filter((day) => !isScheduledClosed(day) && !(coverageMap.get(day) ?? 0)).length
  const daily = [...days30, today].map((day) => {
    const count = coverageMap.get(day) ?? 0
    const closed = !count && day !== today && isScheduledClosed(day)
    const label = day === today ? `Today: ${count} transactions so far`
      : `${formatDate(day)}: ${closed ? 'closed in saved trading hours' : `${count} transactions`}`
    return { day, count, label, closed }
  })
  const peak = Math.max(1, ...daily.map(({ count }) => count))

  const daysSince = status?.daysSinceLatest ?? null
  // Recency and coverage are separate facts (Q-15): a recent last sale no longer reads as "up to date"
  // when most of the last 30 days hold no sales.
  const freshness = dataFreshness(status, days30, isScheduledClosed, today)
  let statusColor = 'text-danger'
  let statusSubtitle = 'Upload your first sales CSV or XLSX to get started.'
  let statusAction: string | null = null

  if (!loading && status && status.latestDataDate) {
    if (freshness.recency === 'current') {
      statusColor = 'text-guava-green'
    } else if (freshness.recency === 'behind') {
      statusColor = 'text-guava-yellow'
    }

    const txLabel = status.totalTransactions.toLocaleString() + ' transactions'
    const span = status.earliestDataDate
      ? monthsSpan(status.earliestDataDate, status.latestDataDate)
      : ''
    statusSubtitle = `${txLabel}${span ? ` across ${span}` : ''}`

    // "Data is 4 days behind" states a fact the owner already knows and gives them
    // nothing to do with it. Name the window they need to export, starting the day
    // after the last sale we hold, so the next file picks up exactly where this one
    // stopped and nothing is either missed or re-imported.
    if (daysSince !== null && daysSince >= 2) {
      const from = formatDate(toLocalDateOnly(addLocalDays(parseDateOnly(status.latestDataDate), 1)))
      statusAction = `Export ${from} onwards from your till and upload it here.`
    }
  }

  const isActionNeeded = !status?.latestDataDate || (daysSince !== null && daysSince >= 2)

  return (
    <Card className="data-summary">
      <CardHeader>
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-guava-red-text" />
          <CardTitle>Data Status</CardTitle>
        </div>

      </CardHeader>
      <CardContent>
        {loading ? (
          <div role="status" className="loading-feedback flex items-center gap-2 text-muted text-sm py-2 min-h-48 md:min-h-24 xl:min-h-20">
            <div className="w-4 h-4 border-2 border-rule/30 border-t-rule rounded-full animate-spin" />
            Checking data status…
          </div>
        ) : error ? (
          <div className="flex flex-col items-start gap-3 py-2" role="alert">
            <div>
              <p className="text-sm font-medium text-danger">Data status is unavailable</p>
              <p className="mt-1 text-xs text-muted">Guava could not verify freshness. Your uploaded data has not been removed.</p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>Try again</Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            {/* Left: status */}
            <div className="min-w-0 flex-1 basis-64">
              <div className={cn('inline-flex items-center gap-1.5 text-sm font-semibold mb-2', statusColor)}>
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                {freshness.recencyLabel}
                {freshness.behindLabel && ` · ${freshness.behindLabel}`}
              </div>
              {freshness.coverageLabel && <p className="coverage-count">{freshness.coverageLabel}</p>}
              <p className="text-muted text-sm break-words">{statusSubtitle}</p>
              {statusAction && (
                <p className="text-text text-sm mt-1">{statusAction}</p>
              )}
            </div>

            {/* Middle: 30-day coverage strip */}
            <div className="min-w-0 flex-1 basis-96">
              <div className="sales-key">
                <span>Last 30 days</span>
                <strong>{daily[index].label}</strong>
              </div>
              <div className="sales-chart">
                <div role="list" aria-label="Data coverage for the last 30 completed days, plus today">
                  {daily.map(({ day, count, label, closed }, position) => (
                    <div
                      key={day}
                      role="listitem"
                      aria-label={label}
                      title={label}
                      data-selected={position === index}
                      data-closed={closed}
                      data-empty={!count}
                      style={{ height: `${count / peak * 100}%` }}
                    />
                  ))}
                </div>
                <input
                  type="range"
                  min="0"
                  max="30"
                  value={index}
                  aria-valuenow={index}
                  aria-valuetext={daily[index].label}
                  aria-label="Inspect daily transactions"
                  onChange={(event) => setIndex(Number(event.currentTarget.value))}
                />
              </div>
              <div className="sales-axis" aria-hidden="true">
                <span>{formatDate(days30[0])}</span><span>Today</span>
              </div>
              {/* The strip carries has-data/no-data in colour alone, which is
                  neither readable by a screen reader nor safe for a colour
                  vision deficiency. This is the text equivalent. */}
              <p className="text-muted text-xs mt-1.5">
                {closedWeekdays.size > 0
                  ? emptyDayCount === 0
                    ? 'No missing scheduled trading days in the last 30 completed days. Today is still in progress.'
                    : `${emptyDayCount} scheduled trading days in the last 30 completed days have no data. Saved closed days are excluded. Today is still in progress.`
                  : emptyDayCount === 0
                  ? 'All 30 completed days have data. Today is still in progress.'
                  : `${emptyDayCount} of the last 30 completed days have no data. Today is still in progress.`}
              </p>
            </div>

            {/* Right: action */}
            <div className={freshness.upToDate ? "sr-only" : "shrink-0"}>
              {isActionNeeded ? (
                <Button
                  size="sm"
                  className="bg-action text-on-action"
                  onClick={onUploadClick}
                  disabled={uploadDisabled}
                >
                  <Upload className="w-3.5 h-3.5" />
                  Upload latest data
                </Button>
              ) : freshness.upToDate ? (
                <div className="flex items-center gap-1.5 text-guava-green text-sm font-medium">
                  <CheckCircle className="w-4 h-4" />
                  Up to date
                </div>
              ) : (
                <Button variant="outline" size="sm" className="rounded-lg" onClick={onUploadClick} disabled={uploadDisabled}>
                  <Upload className="w-3.5 h-3.5" />
                  Upload missing days
                </Button>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
