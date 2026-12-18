import { useAnalyticsRetryDelay, type AnalyticsFailure } from '@/lib/analyticsErrors'
import { describeApiError, readApiError, waitSeconds } from '@/lib/apiErrors'
import { formatDayRange, trendCaptionFrom, type TrendMeta } from '@/lib/analyticsWindow'
import { useState, useEffect } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import type { RevenueAnalytics, RevenueData, HeatmapCell } from '@/types'

// Whole rands are right for totals and wrong for the per-transaction and
// per-hour averages this also formats: an average tip of R4.50 printed as "R5",
// and R0.40 as "R0", which reads as "nobody tips".
export function formatZAR(amount: number, decimals = 0) {
  return `R${amount.toLocaleString('en-ZA', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`
}

export function formatTrend(trend: number) {
  return `${trend >= 0 ? '+' : ''}${trend.toFixed(1)}%`
}

export function formatCount(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

export function numberValue(value: unknown) {
  return typeof value === 'number' ? value : Number(value || 0)
}

export type TabId = 'revenue' | 'items' | 'heatmap' | 'customers' | 'combos'

export const TABS: { id: TabId; label: string }[] = [
  { id: 'revenue', label: 'Revenue' },
  { id: 'items', label: 'Items' },
  { id: 'heatmap', label: 'Heatmap' },
  { id: 'customers', label: 'Customers' },
  { id: 'combos', label: 'Combos' },
]

export const CHART_TOOLTIP_STYLE = {
  background: 'var(--color-surface)',
  border: '1px solid var(--color-border)',
  borderRadius: 8,
  color: 'var(--color-text)',
}

export const BAR_HOVER_CURSOR = { fill: 'var(--color-selected)' }
export const BAR_ACTIVE_STYLE = { fill: 'var(--color-brand)' }
// Recharts only measures its wrapper after mount. Until then it renders
// nothing and warns "width(-1) and height(-1)". Start each chart from a
// plausible size so first paint is a chart; the measured size follows at once.
export const CHART_INITIAL_WIDTH = 600
export const CHART_HEIGHT = 300
export const DONUT_SIZE = 200

export type PeriodId = '7d' | '30d' | '90d'

export interface RevenueResponse {
  data: RevenueData[]
  summary: {
    openDays?: number
    totalRevenue: number
    avgDailyRevenue: number
    bestDay: RevenueAnalytics['bestDay'] | null
    worstDay: RevenueAnalytics['worstDay'] | null
    trend: number | null
  }
  meta?: TrendMeta & { summary?: RevenueResponse['summary'] }
}




export interface ComboItem {
  pair: [string, string]
  count: number
}

function daysForPeriod(period: PeriodId): number {
  return period === '7d' ? 7 : period === '30d' ? 30 : 90
}

// The server owns the cafe calendar, including local midnight and daylight saving.
export function windowQuery(period: PeriodId) {
  return `days=${daysForPeriod(period)}`
}

export const DAY_LABELS_BY_INDEX = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const DAY_ROWS = [
  { label: 'Mon', value: 1 },
  { label: 'Tue', value: 2 },
  { label: 'Wed', value: 3 },
  { label: 'Thu', value: 4 },
  { label: 'Fri', value: 5 },
  { label: 'Sat', value: 6 },
  { label: 'Sun', value: 0 },
]
const ALL_HOURS = Array.from({ length: 17 }, (_, i) => i + 6) // 06:00 - 22:00

// Only show hours the cafe actually trades. Rendering a fixed 06:00-22:00 grid
// left a third of the heatmap as permanently empty columns, which made the
// busy hours look narrower than they are.
export function tradingHoursFrom(cells: HeatmapCell[]): number[] {
  const active = cells.filter((cell) => (cell.revenue ?? 0) > 0 || (cell.transactions ?? 0) > 0)
  if (active.length === 0) return ALL_HOURS
  const min = Math.min(...active.map((cell) => cell.hour))
  const max = Math.max(...active.map((cell) => cell.hour))
  return ALL_HOURS.filter((hour) => hour >= min && hour <= max)
}



// Colour was the only thing saying which range was applied, so every number on
// the page was unattributed for a screen-reader user.
export function PeriodSelector({ period, onChange }: { period: PeriodId; onChange: (p: PeriodId) => void }) {
  return (
    <div className="guava-range" role="group" aria-label="Date range">
      {(['7d', '30d', '90d'] as PeriodId[]).map((p) => (
        <button key={p} type="button"
          aria-pressed={period === p}
          aria-label={`Last ${daysForPeriod(p)} days`}
          onClick={() => onChange(p)}>
          {daysForPeriod(p)} days
        </button>
      ))}
    </div>
  )
}

// Every tab used to dead-end on its own error: no retry, and the range selector
// unmounted with it, so the one thing that might have helped — asking for a
// smaller window — was gone too.
function analyticsError(error: unknown, fallback: string): string {
  return describeApiError(readApiError(error), { title: fallback, body: fallback }).body
}

export function analyticsFailure(error: unknown, fallback: string): AnalyticsFailure {
  return { message: analyticsError(error, fallback), retryDelayMs: (waitSeconds(readApiError(error)) ?? 0) * 1000 }
}

export function TabError({ error, onRetry }: { error: AnalyticsFailure; onRetry: () => void }) {
  const disabled = useAnalyticsRetryDelay(error.retryDelayMs)
  const [remaining, setRemaining] = useState(Math.ceil(error.retryDelayMs / 1000))
  useEffect(() => {
    const until = Date.now() + error.retryDelayMs
    setRemaining(Math.ceil(error.retryDelayMs / 1000))
    if (!error.retryDelayMs) return
    const timer = setInterval(() => setRemaining(Math.max(0, Math.ceil((until - Date.now()) / 1000))), 1000)
    return () => clearInterval(timer)
  }, [error])
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center" role="alert">
      <p className="text-muted text-sm">{error.message}</p>
      {remaining > 0 && <p className="text-muted text-sm mt-2">Try again in {remaining} seconds.</p>}
      <Button variant="outline" size="sm" className="mt-4" disabled={disabled} onClick={onRetry}>
        Retry
      </Button>
    </div>
  )
}



export function trendCaptionContent(meta?: TrendMeta): React.ReactNode {
  const caption = trendCaptionFrom(meta)
  if (!meta?.effectiveWindow || !meta.comparisonWindow || meta.trendReason) return caption
  const suffix = caption.includes(' · ') ? ` · ${caption.split(' · ')[1]}` : ''
  return <span role="group" aria-label="Revenue comparison">
    <span className="whitespace-nowrap">{formatDayRange(meta.effectiveWindow)}</span>
    {' vs '}
    <span className="whitespace-nowrap">{formatDayRange(meta.comparisonWindow)}</span>
    {suffix}
  </span>
}

export function EmptyAnalyticsPrompt({ message }: { message: string }) {
  return <div className="py-16 text-center">
    <img className="analytics-empty" src="/art/studio/sales.webp" width="720" height="720" alt="" />
    <p className="text-muted text-sm">{message}</p>
    <p className="mt-1 text-muted text-xs">Import a sales file to build this view.</p>
    <Button asChild className="mt-3" size="sm" variant="outline">
      <Link to="/data-health">Upload sales data</Link>
    </Button>
  </div>
}
