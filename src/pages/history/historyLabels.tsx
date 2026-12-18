import { weatherTempLabel } from '@/lib/forecastSignals'
import { Skeleton } from '@/components/ui/skeleton'
import type { ForecastHistoryRow } from '@/types'
import { parseDateOnly } from '@/lib/date'
import { isWeatherAvailable, weatherUnavailableReason } from '@/lib/forecastSignals'

export const PERIODS = [
  { label: '30d', days: 30 },
  { label: '90d', days: 90 },
  { label: '180d', days: 180 },
  { label: '365d', days: 365 },
]

export const HISTORY_PAGE_SIZE = 30
export const HISTORY_BACKFILL_BATCH_SIZE = 14
// `backfill=sync` runs up to a full batch of forecast generations inside one
// request. The shared axios client times out at 20s, which aborted legitimate
// batches; the upload confirm sets 120s for the same reason.
export const HISTORY_BACKFILL_TIMEOUT_MS = 180_000

export const currency = new Intl.NumberFormat('en-ZA', {
  style: 'currency',
  currency: 'ZAR',
  maximumFractionDigits: 0,
})

export function formatCurrency(value: number | null | undefined) {
  if (value == null || Number.isNaN(value)) return '-'
  return currency.format(value)
}

export function formatDate(date: string) {
  return parseDateOnly(date).toLocaleDateString('en-ZA', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

export function weatherLabel(row: ForecastHistoryRow) {
  const weather = row.weather
  if (!weather) return '-'
  if (!isWeatherAvailable(weather)) return weatherUnavailableReason(weather)
  const rain = weather.precipMm != null && weather.precipMm > 0 ? `, ${weather.precipMm.toFixed(1)}mm` : ''
  return `${weatherTempLabel(weather)}, ${weather.condition}${rain}`
}

// W-10: a chip is a factor that changed this day's figure (the stored active factors), never a raw calendar
// signal. A Starter day that is a payday showed "Payday" while payday was locked and had no effect.
export function factorLabels(row: ForecastHistoryRow) {
  const labels = new Map<string, string>()
  for (const factor of row.factorSummary || []) {
    if (!factor.label) continue
    labels.set(factor.key, factor.effect ? `${factor.label} ${factor.effect}` : factor.label)
  }
  return [...labels.values()]
}

export function LoadingState() {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-24" />
        ))}
      </div>
      <Skeleton className="h-96" />
    </div>
  )
}
